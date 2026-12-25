using System.IO;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using UnityEngine.SceneManagement;

public static class BuildScript
{
    [MenuItem("WorldOfBasketBots/Build Scene And WebGL")]
    public static void BuildAll()
    {
        Debug.Log("[WorldOfBasketBots] Starting automated Unity 6 URP scene + WebGL build...");

        Directory.CreateDirectory("Assets/Materials");
        Directory.CreateDirectory("Assets/Prefabs");
        Directory.CreateDirectory("Assets/Resources");
        Directory.CreateDirectory("Assets/Scenes");

        Shader litShader = Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard");
        Shader unlitShader = Shader.Find("Universal Render Pipeline/Unlit") ?? Shader.Find("Unlit/Color");

        // Save VFXUnlit.mat in Resources so URP/Unlit is never stripped from WebGL
        Material vfxUnlit = new Material(unlitShader);
        vfxUnlit.color = Color.white;
        CreateOrReplaceAsset(vfxUnlit, "Assets/Resources/VFXUnlit.mat");

        GameObject courtAsset = AssetDatabase.LoadAssetAtPath<GameObject>("Assets/Models/BasketballCourt.fbx");
        GameObject botAsset = AssetDatabase.LoadAssetAtPath<GameObject>("Assets/Models/StickmanBot.fbx");
        GameObject ballAsset = AssetDatabase.LoadAssetAtPath<GameObject>("Assets/Models/Basketball.fbx");

        if (courtAsset == null || botAsset == null || ballAsset == null)
        {
            Debug.LogError($"[WorldOfBasketBots] Missing FBX! court={courtAsset != null} bot={botAsset != null} ball={ballAsset != null}");
            EditorApplication.Exit(1);
            return;
        }

        // Create Prefabs with cel-shaded URP materials + inverted-hull black outlines
        GameObject botPrefab = CreateCleanPrefab(botAsset, "Assets/Prefabs/StickmanBot.prefab", litShader, unlitShader, true);
        GameObject ballPrefab = CreateCleanPrefab(ballAsset, "Assets/Prefabs/Basketball.prefab", litShader, unlitShader, false);

        // Create Scene
        Scene scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);

        // Ambient Polished Arena Lighting
        RenderSettings.ambientMode = AmbientMode.Trilight;
        RenderSettings.ambientSkyColor = new Color(0.58f, 0.68f, 0.88f);
        RenderSettings.ambientEquatorColor = new Color(0.38f, 0.42f, 0.50f);
        RenderSettings.ambientGroundColor = new Color(0.20f, 0.17f, 0.15f);

        GameObject sunGo = new GameObject("ArenaKeyLight");
        Light sun = sunGo.AddComponent<Light>();
        sun.type = LightType.Directional;
        sun.intensity = 1.55f;
        sun.color = new Color(1f, 0.97f, 0.93f);
        sun.shadows = LightShadows.Soft;
        sunGo.transform.rotation = Quaternion.Euler(50f, -24f, 0f);

        GameObject fillGo = new GameObject("ArenaFillLight");
        Light fill = fillGo.AddComponent<Light>();
        fill.type = LightType.Directional;
        fill.intensity = 0.62f;
        fill.color = new Color(0.72f, 0.86f, 1f);
        fillGo.transform.rotation = Quaternion.Euler(30f, 148f, 0f);

        // URP High Color Grading & Ambient Post-Processing Global Volume
        CreatePostProcessVolume();

        // Instantiate Court
        GameObject courtObj = (GameObject)PrefabUtility.InstantiatePrefab(courtAsset);
        courtObj.name = "BasketballCourt";
        courtObj.transform.position = Vector3.zero;
        AssignURPMaterials(courtObj, litShader, unlitShader, "Court");
        NormalizeGroundY(courtObj, 0f);

        // Broadcast / Hero Camera with URP Post-Processing enabled
        GameObject camGo = new GameObject("Main Camera");
        camGo.tag = "MainCamera";
        Camera cam = camGo.AddComponent<Camera>();
        cam.clearFlags = CameraClearFlags.SolidColor;
        cam.backgroundColor = new Color(0.04f, 0.06f, 0.12f);
        cam.fieldOfView = 42f;
        cam.nearClipPlane = 0.25f;
        cam.farClipPlane = 120f;
        camGo.transform.position = new Vector3(0f, 10.8f, -17.2f);
        camGo.transform.LookAt(new Vector3(0f, 1.2f, 0f));
        camGo.AddComponent<AudioListener>();

        UniversalAdditionalCameraData camData = camGo.AddComponent<UniversalAdditionalCameraData>();
        camData.renderPostProcessing = true;
        camData.antialiasing = AntialiasingMode.FastApproximateAntialiasing;

        BasketCamera basketCam = camGo.AddComponent<BasketCamera>();

        // GameManager
        GameObject gmGo = new GameObject("GameManager");
        BasketGameManager gm = gmGo.AddComponent<BasketGameManager>();
        gm.stickmanPrefab = botPrefab;
        gm.ballPrefab = ballPrefab;
        gm.basketCam = basketCam;
        gm.rimLeft = FindRec(courtObj.transform, "RimL");
        gm.rimRight = FindRec(courtObj.transform, "RimR");

        string scenePath = "Assets/Scenes/WorldOfBasketBots.unity";
        EditorSceneManager.SaveScene(scene, scenePath);
        AssetDatabase.SaveAssets();
        AssetDatabase.Refresh();

        // PlayerSettings: ZERO Unity Splash/Logo, Game Scientists branding
        PlayerSettings.companyName = "Game Scientists";
        PlayerSettings.productName = "A World of BasketBots";
        PlayerSettings.SplashScreen.show = false;
        PlayerSettings.SplashScreen.showUnityLogo = false;
        PlayerSettings.WebGL.compressionFormat = WebGLCompressionFormat.Disabled;
        PlayerSettings.WebGL.decompressionFallback = false;
        PlayerSettings.WebGL.nameFilesAsHashes = false;
        PlayerSettings.WebGL.template = "PROJECT:GameScientists";
        PlayerSettings.colorSpace = ColorSpace.Linear;

        string buildDir = "Build/WebGL";
        Directory.CreateDirectory(buildDir);
        BuildPlayerOptions opts = new BuildPlayerOptions
        {
            scenes = new[] { scenePath },
            locationPathName = buildDir,
            target = BuildTarget.WebGL,
            options = BuildOptions.None
        };

        var report = BuildPipeline.BuildPlayer(opts);
        if (report.summary.result != UnityEditor.Build.Reporting.BuildResult.Succeeded)
        {
            Debug.LogError("[WorldOfBasketBots] WebGL Build FAILED: " + report.summary.result);
            EditorApplication.Exit(1);
            return;
        }
        Debug.Log("[WorldOfBasketBots] WebGL Build SUCCEEDED! Size=" + report.summary.totalSize + " bytes");
        EditorApplication.Exit(0);
    }

    private static void CreatePostProcessVolume()
    {
        GameObject volGo = new GameObject("ArenaPostProcessVolume");
        Volume vol = volGo.AddComponent<Volume>();
        vol.isGlobal = true;
        vol.priority = 1f;

        VolumeProfile profile = ScriptableObject.CreateInstance<VolumeProfile>();

        Tonemapping tone = profile.Add<Tonemapping>(true);
        tone.mode.Override(TonemappingMode.ACES);

        Bloom bloom = profile.Add<Bloom>(true);
        bloom.threshold.Override(0.88f);
        bloom.intensity.Override(0.45f);
        bloom.scatter.Override(0.66f);

        ColorAdjustments colorAdj = profile.Add<ColorAdjustments>(true);
        colorAdj.postExposure.Override(0.22f);
        colorAdj.contrast.Override(16f);
        colorAdj.saturation.Override(20f);

        Vignette vig = profile.Add<Vignette>(true);
        vig.intensity.Override(0.20f);
        vig.smoothness.Override(0.45f);

        CreateOrReplaceAsset(profile, "Assets/Materials/ArenaPostProcessProfile.asset");
        vol.sharedProfile = profile;
    }

    private static GameObject CreateCleanPrefab(GameObject fbxAsset, string prefabPath, Shader litShader, Shader unlitShader, bool isStickman)
    {
        GameObject root = new GameObject(Path.GetFileNameWithoutExtension(prefabPath));
        GameObject visual = (GameObject)PrefabUtility.InstantiatePrefab(fbxAsset);
        visual.transform.SetParent(root.transform, false);
        AssignURPMaterials(visual, litShader, unlitShader, root.name);

        if (isStickman)
        {
            // Verify FaceLine is on +Z side of Head; if on -Z, flip visual 180 deg around Y
            Transform head = FindRec(visual.transform, "Head");
            Transform fl = FindRec(visual.transform, "FaceLine");
            if (head != null && fl != null && fl.position.z < head.position.z)
            {
                visual.transform.localRotation = Quaternion.Euler(0f, 180f, 0f);
                Debug.Log("[WorldOfBasketBots] Auto-oriented StickmanBot FaceLine toward +Z.");
            }
            NormalizeGroundY(root, 1.66f);
        }

        GameObject saved = PrefabUtility.SaveAsPrefabAsset(root, prefabPath);
        Object.DestroyImmediate(root);
        return saved;
    }

    private static void NormalizeGroundY(GameObject root, float targetHeight)
    {
        Renderer[] rends = root.GetComponentsInChildren<Renderer>(true);
        if (rends.Length == 0) return;
        Bounds b = rends[0].bounds;
        for (int i = 1; i < rends.Length; i++)
        {
            if (rends[i].gameObject.name.Contains("Apron") || rends[i].gameObject.name.Contains("Stand") || rends[i].gameObject.name.Contains("EndWall"))
                continue;
            b.Encapsulate(rends[i].bounds);
        }

        if (targetHeight > 0f && b.size.y > 0.05f)
        {
            float scale = targetHeight / b.size.y;
            if (Mathf.Abs(scale - 1f) > 0.04f)
            {
                root.transform.GetChild(0).localScale *= scale;
                // Recompute bounds after scale
                b = rends[0].bounds;
                for (int i = 1; i < rends.Length; i++) b.Encapsulate(rends[i].bounds);
            }
            // Place feet flush at Y = 0
            if (Mathf.Abs(b.min.y) > 0.005f)
            {
                Vector3 p = root.transform.GetChild(0).localPosition;
                p.y -= b.min.y;
                root.transform.GetChild(0).localPosition = p;
            }
        }
        Debug.Log($"[WorldOfBasketBots] Normalized {root.name}: minY={b.min.y:F3} size={b.size}");
    }

    private static void AssignURPMaterials(GameObject root, Shader litShader, Shader unlitShader, string prefix)
    {
        Renderer[] renderers = root.GetComponentsInChildren<Renderer>(true);
        foreach (Renderer r in renderers)
        {
            string objName = r.gameObject.name;
            Material[] mats = r.sharedMaterials;
            Material[] newMats = new Material[mats.Length];

            for (int i = 0; i < mats.Length; i++)
            {
                string mName = mats[i] != null ? mats[i].name : objName;
                string safeName = $"{prefix}_{mName}".Replace(" ", "_").Replace(":", "_");
                string matPath = $"Assets/Materials/{safeName}.mat";

                Material existing = AssetDatabase.LoadAssetAtPath<Material>(matPath);
                if (existing != null)
                {
                    newMats[i] = existing;
                    continue;
                }

                bool isOutline = mName.Contains("Outline") || objName.Contains("Outline");
                Material m = new Material(isOutline ? unlitShader : litShader);

                if (isOutline)
                {
                    // Inverted-hull cel outline: unlit pure ink black with back-face culling (_Cull = 2)
                    Color ink = new Color(0.015f, 0.018f, 0.024f, 1f);
                    m.color = ink;
                    if (m.HasProperty("_BaseColor")) m.SetColor("_BaseColor", ink);
                    if (m.HasProperty("_Cull")) m.SetFloat("_Cull", 2f);
                }
                else
                {
                    Color col = Color.white;
                    float smooth = 0.35f;
                    float metallic = 0.05f;
                    Color emission = Color.black;

                    if (mName.Contains("HeadWhite")) { col = new Color(0.98f, 0.99f, 1.0f); smooth = 0.28f; emission = new Color(0.08f, 0.08f, 0.09f); }
                    else if (mName.Contains("EyeBlack")) { col = new Color(0.02f, 0.022f, 0.028f); smooth = 0.22f; }
                    else if (mName.Contains("StickBody")) { col = new Color(0.04f, 0.045f, 0.058f); smooth = 0.80f; metallic = 0.16f; }
                    else if (mName.Contains("Scarf")) { col = new Color(0.14f, 0.56f, 1.0f); smooth = 0.22f; emission = new Color(0.04f, 0.08f, 0.12f); }
                    else if (mName.Contains("BallOrange")) { col = new Color(0.96f, 0.40f, 0.06f); smooth = 0.40f; }
                    else if (mName.Contains("BallSeam")) { col = new Color(0.03f, 0.03f, 0.04f); smooth = 0.25f; }
                    else if (mName.Contains("CourtWood")) { col = new Color(0.76f, 0.57f, 0.36f); smooth = 0.76f; }
                    else if (mName.Contains("CourtPaint")) { col = new Color(0.12f, 0.24f, 0.48f); smooth = 0.72f; }
                    else if (mName.Contains("CenterLogo")) { col = new Color(0.09f, 0.18f, 0.38f); smooth = 0.78f; }
                    else if (mName.Contains("CourtLines") || mName.Contains("NetWhite")) { col = new Color(0.98f, 0.99f, 1.0f); smooth = 0.35f; }
                    else if (mName.Contains("RimOrange")) { col = new Color(0.98f, 0.28f, 0.04f); smooth = 0.65f; metallic = 0.45f; }
                    else if (mName.Contains("ArenaLEDCyan")) { col = new Color(0.18f, 0.88f, 1.0f); emission = new Color(0.36f, 1.75f, 2.2f); }
                    else if (mName.Contains("ArenaLEDAmber")) { col = new Color(1.0f, 0.56f, 0.14f); emission = new Color(2.0f, 1.1f, 0.28f); }
                    else if (mName.Contains("ArenaApron") || mName.Contains("ArenaStand") || mName.Contains("ArenaDark"))
                    { col = new Color(0.08f, 0.10f, 0.16f); smooth = 0.38f; metallic = 0.20f; }
                    else if (mName.Contains("BackboardGlass"))
                    {
                        col = new Color(0.84f, 0.93f, 1.0f, 0.28f);
                        smooth = 0.92f;
                        m.SetFloat("_Surface", 1f);
                        m.SetFloat("_Blend", 0f);
                        m.SetFloat("_ZWrite", 0f);
                        m.SetInt("_SrcBlend", (int)BlendMode.SrcAlpha);
                        m.SetInt("_DstBlend", (int)BlendMode.OneMinusSrcAlpha);
                        m.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");
                        m.renderQueue = 3000;
                    }

                    m.color = col;
                    if (m.HasProperty("_BaseColor")) m.SetColor("_BaseColor", col);
                    if (m.HasProperty("_Smoothness")) m.SetFloat("_Smoothness", smooth);
                    if (m.HasProperty("_Metallic")) m.SetFloat("_Metallic", metallic);
                    if (emission != Color.black && m.HasProperty("_EmissionColor"))
                    {
                        m.EnableKeyword("_EMISSION");
                        m.SetColor("_EmissionColor", emission);
                    }
                }

                CreateOrReplaceAsset(m, matPath);
                newMats[i] = m;
            }
            r.sharedMaterials = newMats;
        }
    }

    private static void CreateOrReplaceAsset(Object asset, string path)
    {
        if (AssetDatabase.LoadAssetAtPath<Object>(path) != null)
            AssetDatabase.DeleteAsset(path);
        AssetDatabase.CreateAsset(asset, path);
    }

    private static Transform FindRec(Transform root, string exactName)
    {
        if (root == null) return null;
        if (root.name == exactName || root.name.EndsWith("_" + exactName)) return root;
        for (int i = 0; i < root.childCount; i++)
        {
            Transform r = FindRec(root.GetChild(i), exactName);
            if (r != null) return r;
        }
        return null;
    }
}
