using System.Collections;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.UI;

public enum GameState
{
    MainMenu,
    LoadingTransition,
    Playing
}

/// <summary>
/// Lean, zero-bug core controller for A World of BasketBots:
/// - Main Menu ("A WORLD OF BASKETBOTS" + Play button + live 3D stickman spinning basketball on hand)
/// - Animated fade/wipe transition + "made by Game Scientists" loading screen (zero Unity logo)
/// - 5v5 gameplay with 10 distinct colored scarves, solid physics, dribble combos,
///   slow-mo charged shot (charge bar + limited time), and run-up jump into slow-mo charged dunk
/// - Bulletproof Time.timeScale restoration so slow-mo can NEVER get stuck
/// </summary>
public class BasketGameManager : MonoBehaviour
{
    public static BasketGameManager Instance { get; private set; }

    public GameObject stickmanPrefab;
    public GameObject ballPrefab;
    public BasketCamera basketCam;
    public Transform rimLeft;
    public Transform rimRight;

    public BasketballController ball;
    public List<PlayerBot> teamBlue = new List<PlayerBot>();
    public List<PlayerBot> teamRed = new List<PlayerBot>();
    public PlayerBot userBot;
    public PlayerBot menuHeroBot;

    public GameState CurrentState { get; private set; } = GameState.MainMenu;
    public bool IsChargingShot => isChargingShot;

    // Distinct scarf colors for all 10 players (5v5: Cool Spectrum vs Warm Spectrum)
    private static readonly Color[] TeamBlueScarves =
    {
        new Color(0.12f, 0.56f, 1.00f), // Cobalt Blue
        new Color(0.06f, 0.86f, 0.94f), // Electric Cyan
        new Color(0.18f, 0.86f, 0.48f), // Mint Emerald
        new Color(0.48f, 0.36f, 1.00f), // Indigo Violet
        new Color(0.55f, 0.90f, 1.00f), // Ice Sky
    };

    private static readonly Color[] TeamRedScarves =
    {
        new Color(0.98f, 0.20f, 0.24f), // Crimson Red
        new Color(1.00f, 0.54f, 0.10f), // Flame Orange
        new Color(1.00f, 0.82f, 0.12f), // Solar Gold
        new Color(0.98f, 0.28f, 0.68f), // Neon Magenta
        new Color(1.00f, 0.42f, 0.38f), // Coral Sunset
    };

    // Match score & clocks
    private int scoreBlue;
    private int scoreRed;
    private float matchClock = 120f;
    private float shotClock = 24f;

    // Bulletproof Slow-Mo state (unscaled time!)
    private float targetTimeScale = 1f;
    private float slowMoSafetyTimer;

    // Slow-Mo Charged Shot & Dunk Charge Bar
    private bool isChargingShot;
    private bool isChargingDunk;
    private float chargeElapsed;
    private const float ShotChargeWindow = 1.35f;
    private const float DunkChargeWindow = 1.15f;
    private float currentChargeValue; // 0..1

    // Loading transition state
    private float loadingTimer;
    private const float LoadingDuration = 1.15f;
    private bool teamsSpawned;

    // Rim shake & net swish state
    private Vector3 rimLeftBasePos, rimRightBasePos;
    private float rimShakeL, rimShakeR;
    private Transform netLeft, netRight;
    private Quaternion netLeftBaseRot, netRightBaseRot;
    private float netSwishL, netSwishR;

    // JS / Mobile GamePad input bridge
    private Vector2 jsMove;
    private bool jsSprint;

    // UI Elements
    private Canvas mainCanvas;
    private GameObject menuPanel;
    private CanvasGroup menuGroup;
    private GameObject loadingPanel;
    private CanvasGroup loadingGroup;
    private Image loadingBarFill;
    private GameObject hudPanel;
    private Text scoreText;
    private Text clockText;
    private Text calloutText;
    private float calloutTimer;

    private GameObject chargeBarRoot;
    private Text chargeBarLabel;
    private Image chargeBarFill;
    private Image chargeTimerFill;

    private void Awake()
    {
        Instance = this;
        RestoreNormalTime();
    }

#if UNITY_WEBGL && !UNITY_EDITOR
    [DllImport("__Internal")]
    private static extern void GSNotifyMenuReady();
#endif

    private void Start()
    {
        CacheHoopParts();
        BuildRuntimeUI();
        EnterMainMenu();
        StartCoroutine(WaitAndNotifyMenuReady());
    }

    private IEnumerator WaitAndNotifyMenuReady()
    {
        // Wait until Unity's Personal splash (if any) is 100% finished + 4 live Main Menu frames have rendered
        float timeout = 8f;
        while (!SplashScreen.isFinished && timeout > 0f)
        {
            timeout -= Time.unscaledDeltaTime;
            yield return null;
        }
        yield return null;
        yield return null;
        yield return null;
        yield return null;
#if UNITY_WEBGL && !UNITY_EDITOR
        GSNotifyMenuReady();
#endif
    }

    private void OnDisable() => RestoreNormalTime();
    private void OnDestroy() => RestoreNormalTime();
    private void OnApplicationPause(bool paused) { if (paused) RestoreNormalTime(); }

    private void CacheHoopParts()
    {
        if (rimLeft != null)
        {
            rimLeftBasePos = rimLeft.localPosition;
            netLeft = FindRec(rimLeft, "NetL");
            if (netLeft != null) netLeftBaseRot = netLeft.localRotation;
        }
        if (rimRight != null)
        {
            rimRightBasePos = rimRight.localPosition;
            netRight = FindRec(rimRight, "NetR");
            if (netRight != null) netRightBaseRot = netRight.localRotation;
        }
    }

    // ==================== GAME FLOW ====================

    private void EnterMainMenu()
    {
        CurrentState = GameState.MainMenu;
        RestoreNormalTime();
        ClearChargeState();

        if (menuPanel != null) menuPanel.SetActive(true);
        if (menuGroup != null) menuGroup.alpha = 1f;
        if (loadingPanel != null) loadingPanel.SetActive(false);
        if (hudPanel != null) hudPanel.SetActive(false);

        if (ball == null && ballPrefab != null)
        {
            GameObject bGo = Instantiate(ballPrefab, new Vector3(0f, 1.5f, 0f), Quaternion.identity);
            bGo.name = "Basketball";
            ball = bGo.GetComponent<BasketballController>() ?? bGo.AddComponent<BasketballController>();
        }

        if (menuHeroBot == null && stickmanPrefab != null)
        {
            GameObject heroGo = Instantiate(stickmanPrefab, new Vector3(0.45f, 0f, -0.5f), Quaternion.Euler(0f, 165f, 0f));
            heroGo.name = "MenuHeroStickman";
            menuHeroBot = heroGo.GetComponent<PlayerBot>() ?? heroGo.AddComponent<PlayerBot>();
            menuHeroBot.Init(0, 0, TeamBlueScarves[0], Vector3.zero);
        }

        if (menuHeroBot != null)
        {
            menuHeroBot.gameObject.SetActive(true);
            menuHeroBot.SetRingVisible(false, Color.clear);
        }

        if (ball != null) ball.StartMenuSpin(menuHeroBot);
        if (basketCam != null && menuHeroBot != null) basketCam.SnapToMenuHero(menuHeroBot.transform);
    }

    public void OnPlayClicked()
    {
        if (CurrentState != GameState.MainMenu) return;
        CurrentState = GameState.LoadingTransition;
        loadingTimer = 0f;
        if (loadingPanel != null) loadingPanel.SetActive(true);
        if (loadingGroup != null) loadingGroup.alpha = 0f;
    }

    private void BeginMatchPlay()
    {
        if (menuHeroBot != null) menuHeroBot.gameObject.SetActive(false);
        if (menuPanel != null) menuPanel.SetActive(false);
        if (loadingPanel != null) loadingPanel.SetActive(false);
        if (hudPanel != null) hudPanel.SetActive(true);

        if (!teamsSpawned)
        {
            SpawnTeams();
            teamsSpawned = true;
        }

        scoreBlue = 0;
        scoreRed = 0;
        matchClock = 120f;
        shotClock = 24f;
        ResetPositionsForTipOff(0);

        CurrentState = GameState.Playing;
        if (basketCam != null)
        {
            basketCam.target = ball != null ? ball.transform : null;
            basketCam.BeginSweepToPlay();
        }
        ShowCallout("TIP-OFF!", new Color(0.32f, 0.90f, 1f));
    }

    private void SpawnTeams()
    {
        if (stickmanPrefab == null) return;

        Vector3[] blueAnchors =
        {
            new Vector3(-1.8f, 0f,  0.0f),
            new Vector3(-4.8f, 0f,  3.2f),
            new Vector3(-4.8f, 0f, -3.2f),
            new Vector3(-8.4f, 0f,  2.2f),
            new Vector3(-8.4f, 0f, -2.2f),
        };
        Vector3[] redAnchors =
        {
            new Vector3( 1.8f, 0f,  0.0f),
            new Vector3( 4.8f, 0f,  3.2f),
            new Vector3( 4.8f, 0f, -3.2f),
            new Vector3( 8.4f, 0f,  2.2f),
            new Vector3( 8.4f, 0f, -2.2f),
        };

        teamBlue.Clear();
        teamRed.Clear();

        for (int i = 0; i < 5; i++)
        {
            GameObject bGo = Instantiate(stickmanPrefab, blueAnchors[i], Quaternion.Euler(0f, 90f, 0f));
            bGo.name = "BlueBot_" + i;
            PlayerBot b = bGo.GetComponent<PlayerBot>() ?? bGo.AddComponent<PlayerBot>();
            b.Init(0, i, TeamBlueScarves[i], blueAnchors[i]);
            teamBlue.Add(b);

            GameObject rGo = Instantiate(stickmanPrefab, redAnchors[i], Quaternion.Euler(0f, -90f, 0f));
            rGo.name = "RedBot_" + i;
            PlayerBot r = rGo.GetComponent<PlayerBot>() ?? rGo.AddComponent<PlayerBot>();
            r.Init(1, i, TeamRedScarves[i], redAnchors[i]);
            teamRed.Add(r);
        }

        if (teamBlue.Count > 0) SetUserControlled(teamBlue[0]);
    }

    private void ResetPositionsForTipOff(int possessionTeam)
    {
        RestoreNormalTime();
        ClearChargeState();

        for (int i = 0; i < teamBlue.Count; i++)
        {
            teamBlue[i].CancelDunkIfActive();
            teamBlue[i].transform.position = teamBlue[i].formationAnchor;
            teamBlue[i].transform.rotation = Quaternion.Euler(0f, 90f, 0f);
        }
        for (int i = 0; i < teamRed.Count; i++)
        {
            teamRed[i].CancelDunkIfActive();
            teamRed[i].transform.position = teamRed[i].formationAnchor;
            teamRed[i].transform.rotation = Quaternion.Euler(0f, -90f, 0f);
        }

        shotClock = 24f;
        if (ball != null)
        {
            PlayerBot starter = (possessionTeam == 0 && teamBlue.Count > 0) ? teamBlue[0]
                : (teamRed.Count > 0 ? teamRed[0] : null);
            if (starter != null) ball.AttachTo(starter);
        }
        if (teamBlue.Count > 0) SetUserControlled(teamBlue[0]);
    }

    // ==================== SLOW-MO MANAGEMENT (ZERO-BUG) ====================

    public void EnterSlowMo(float scale, float maxUnscaledDuration)
    {
        targetTimeScale = Mathf.Clamp(scale, 0.18f, 1f);
        slowMoSafetyTimer = Mathf.Clamp(maxUnscaledDuration, 0.2f, 2.5f);
    }

    public void ExitSlowMo()
    {
        targetTimeScale = 1f;
        slowMoSafetyTimer = 0f;
    }

    public void RestoreNormalTime()
    {
        targetTimeScale = 1f;
        slowMoSafetyTimer = 0f;
        Time.timeScale = 1f;
        Time.fixedDeltaTime = 0.02f;
    }

    private void UpdateSlowMo(float udt)
    {
        if (slowMoSafetyTimer > 0f)
        {
            slowMoSafetyTimer -= udt;
            if (slowMoSafetyTimer <= 0f)
                targetTimeScale = 1f;
        }
        else if (!isChargingShot && !isChargingDunk)
        {
            targetTimeScale = 1f;
        }

        float nextScale = Mathf.Lerp(Time.timeScale, targetTimeScale, 1f - Mathf.Exp(-14f * udt));
        if (Mathf.Abs(nextScale - 1f) < 0.015f && targetTimeScale >= 0.99f)
            nextScale = 1f;

        Time.timeScale = Mathf.Clamp(nextScale, 0.18f, 1f);
        Time.fixedDeltaTime = Mathf.Clamp(0.02f * Time.timeScale, 0.0036f, 0.02f);
    }

    // ==================== UPDATE LOOP ====================

    private void Update()
    {
        float udt = Time.unscaledDeltaTime;
        if (udt <= 0f) return;

        if (CurrentState == GameState.MainMenu)
        {
            if (menuHeroBot != null && menuHeroBot.animator != null)
                menuHeroBot.animator.UpdateMenuSpinPose(udt);

            if (Input.GetKeyDown(KeyCode.Return) || Input.GetKeyDown(KeyCode.Space))
                OnPlayClicked();
            return;
        }

        if (CurrentState == GameState.LoadingTransition)
        {
            loadingTimer += udt;
            float p = Mathf.Clamp01(loadingTimer / LoadingDuration);

            // Smooth animated fade out menu -> fade in Game Scientists loading -> fill bar -> launch match!
            if (menuGroup != null) menuGroup.alpha = Mathf.Clamp01(1f - p * 4f);
            if (loadingGroup != null)
            {
                float fadeIn = Mathf.Clamp01(p * 4.5f);
                float fadeOut = p > 0.80f ? Mathf.Clamp01((1f - p) / 0.20f) : 1f;
                loadingGroup.alpha = Mathf.Min(fadeIn, fadeOut);
            }
            if (loadingBarFill != null) loadingBarFill.fillAmount = Mathf.SmoothStep(0f, 1f, Mathf.Clamp01(p / 0.82f));

            if (p >= 1f)
                BeginMatchPlay();
            return;
        }

        // Playing State
        UpdateSlowMo(udt);
        HandleKeyboardInput();
        UpdateActiveCharge(udt);
        UpdateHoopAnimations(udt);
        UpdateClocksAndHUD(udt);
    }

    private void HandleKeyboardInput()
    {
        if (Input.GetKeyDown(KeyCode.Space)) BeginShootOrDunkCharge();
        if (Input.GetKeyUp(KeyCode.Space)) ReleaseShootOrDunkCharge();

        if (Input.GetKeyDown(KeyCode.E) || Input.GetKeyDown(KeyCode.V)) BeginDunkAction();
        if (Input.GetKeyUp(KeyCode.E) || Input.GetKeyUp(KeyCode.V))
        {
            if (isChargingDunk) ReleaseDunkCharge();
        }

        if (Input.GetKeyDown(KeyCode.Q) || Input.GetKeyDown(KeyCode.C)) DoDribbleCombo();
        if (Input.GetKeyDown(KeyCode.F) || Input.GetKeyDown(KeyCode.Tab)) DoPassOrSwitch();
        if (Input.GetKeyDown(KeyCode.R)) ResetPositionsForTipOff(0);
    }

    // ==================== ACTIONS (SHOT, DUNK, COMBO, PASS) ====================

    private void BeginShootOrDunkCharge()
    {
        if (CurrentState != GameState.Playing || userBot == null) return;

        // If defender doesn't have the ball, Space jumps to block!
        if (!userBot.HasBall())
        {
            userBot.TriggerBlockJump();
            return;
        }

        // If sprinting/driving hard into dunk range, launch run-up slow-mo charged dunk!
        if (IsUserSprinting() && userBot.CanStartRunUpDunk())
        {
            BeginDunkAction();
            return;
        }

        if (isChargingShot || isChargingDunk || userBot.IsDunking) return;

        isChargingShot = true;
        chargeElapsed = 0f;
        currentChargeValue = 0f;
        EnterSlowMo(0.28f, ShotChargeWindow + 0.25f);
        if (basketCam != null) basketCam.mode = CameraMode.SlowMoShot;
        ShowChargeBar("SHOT CHARGE", true);
    }

    private void ReleaseShootOrDunkCharge()
    {
        if (isChargingDunk)
        {
            ReleaseDunkCharge();
            return;
        }
        if (!isChargingShot) return;
        ExecuteChargedShot();
    }

    private void BeginDunkAction()
    {
        if (CurrentState != GameState.Playing || userBot == null || !userBot.HasBall() || isChargingDunk || isChargingShot)
            return;

        if (!userBot.TryStartRunUpDunk(true))
        {
            ShowCallout("DRIVE CLOSER TO DUNK!", new Color(1f, 0.78f, 0.25f));
            return;
        }

        isChargingDunk = true;
        chargeElapsed = 0f;
        currentChargeValue = 0f;
        EnterSlowMo(0.24f, DunkChargeWindow + 0.25f);
        if (basketCam != null) basketCam.mode = CameraMode.SlowMoDunk;
        ShowChargeBar("DUNK POWER", true);
    }

    private void ReleaseDunkCharge()
    {
        if (!isChargingDunk) return;
        float sweetDist = Mathf.Abs(currentChargeValue - 0.78f);
        float quality = Mathf.Clamp01(1f - sweetDist * 2.2f);
        ClearChargeState();
        ExitSlowMo();
        if (basketCam != null) basketCam.mode = CameraMode.BroadcastPlay;
        if (userBot != null) userBot.CompleteDunkCharge(quality);
    }

    private void UpdateActiveCharge(float udt)
    {
        if (!isChargingShot && !isChargingDunk) return;

        // Cancel cleanly if player lost the ball
        if (userBot == null || (!userBot.HasBall() && !userBot.IsDunking))
        {
            ClearChargeState();
            ExitSlowMo();
            if (basketCam != null) basketCam.mode = CameraMode.BroadcastPlay;
            return;
        }

        float window = isChargingDunk ? DunkChargeWindow : ShotChargeWindow;
        chargeElapsed += udt;

        // Smooth rising meter with slight bounce past peak so timing feels awesome
        float norm = chargeElapsed / window;
        currentChargeValue = norm <= 0.85f ? (norm / 0.85f) * 0.92f : Mathf.Clamp01(0.92f - (norm - 0.85f) * 2.0f);

        if (chargeBarFill != null)
        {
            chargeBarFill.fillAmount = currentChargeValue;
            bool inSweet = currentChargeValue >= 0.66f && currentChargeValue <= 0.88f;
            chargeBarFill.color = inSweet ? new Color(0.20f, 0.96f, 0.45f) : new Color(1f, 0.62f, 0.14f);
        }
        if (chargeTimerFill != null)
            chargeTimerFill.fillAmount = Mathf.Clamp01(1f - norm);

        // Limited time window expired -> auto-release so slow-mo NEVER hangs!
        if (chargeElapsed >= window)
        {
            if (isChargingDunk) ReleaseDunkCharge();
            else ExecuteChargedShot();
        }
    }

    private void ExecuteChargedShot()
    {
        float charge = currentChargeValue;
        ClearChargeState();
        ExitSlowMo();
        if (basketCam != null) basketCam.mode = CameraMode.BroadcastPlay;

        if (userBot == null || !userBot.HasBall() || ball == null) return;

        Vector3 rim = userBot.GetAttackHoopPos();
        float dist = Vector3.Distance(new Vector3(userBot.transform.position.x, 0f, userBot.transform.position.z), new Vector3(rim.x, 0f, rim.z));
        int pts = dist > 6.45f ? 3 : 2;

        // Sweet spot (0.66..0.88) = high-accuracy clean swish!
        float sweetErr = Mathf.Abs(charge - 0.77f);
        bool perfect = sweetErr <= 0.11f;
        float makeChance = perfect ? 0.98f : Mathf.Clamp01(0.84f - sweetErr * 1.45f - dist * 0.015f);
        bool willScore = Random.value <= makeChance;
        bool swish = perfect && willScore;
        bool bankShot = willScore && !swish && Mathf.Abs(userBot.transform.position.z) > 2.0f && dist < 5.8f;

        Vector3 toRim = rim - userBot.transform.position;
        toRim.y = 0f;
        if (toRim.sqrMagnitude > 0.01f) userBot.transform.rotation = Quaternion.LookRotation(toRim.normalized);
        userBot.TriggerShootPose(0.50f);

        Color trailCol = perfect ? new Color(0.22f, 1f, 0.52f) : new Color(1f, 0.62f, 0.16f);
        ball.StartShot(userBot, rim, willScore, swish, bankShot, pts, trailCol);
    }

    public void ExecuteAIShot(PlayerBot shooter)
    {
        if (shooter == null || ball == null) return;
        Vector3 rim = shooter.GetAttackHoopPos();
        float dist = Vector3.Distance(new Vector3(shooter.transform.position.x, 0f, shooter.transform.position.z), new Vector3(rim.x, 0f, rim.z));
        int pts = dist > 6.45f ? 3 : 2;
        bool willScore = Random.value < (pts == 3 ? 0.44f : 0.62f);
        bool swish = willScore && Random.value < 0.55f;
        shooter.TriggerShootPose(0.45f);
        ball.StartShot(shooter, rim, willScore, swish, false, pts, shooter.scarfColor);
    }

    private void DoDribbleCombo()
    {
        if (CurrentState != GameState.Playing || userBot == null) return;
        userBot.TryTriggerDribbleCombo();
    }

    private void DoPassOrSwitch()
    {
        if (CurrentState != GameState.Playing || userBot == null || ball == null) return;

        if (userBot.HasBall())
        {
            PlayerBot target = FindBestPassTarget(userBot);
            if (target != null)
            {
                ball.StartPass(userBot, target, 1.15f);
                SetUserControlled(target);
            }
        }
        else
        {
            // Switch to teammate closest to the ball
            PlayerBot best = null;
            float bestDist = float.MaxValue;
            for (int i = 0; i < teamBlue.Count; i++)
            {
                PlayerBot b = teamBlue[i];
                if (b == null || b == userBot) continue;
                float d = Vector3.Distance(b.transform.position, ball.transform.position);
                if (d < bestDist) { bestDist = d; best = b; }
            }
            if (best != null) SetUserControlled(best);
        }
    }

    private void ClearChargeState()
    {
        isChargingShot = false;
        isChargingDunk = false;
        chargeElapsed = 0f;
        currentChargeValue = 0f;
        ShowChargeBar("", false);
    }

    // ==================== HELPERS & CALLBACKS ====================

    public void SetUserControlled(PlayerBot bot)
    {
        if (bot == null) return;
        userBot = bot;
        for (int i = 0; i < teamBlue.Count; i++)
        {
            bool active = teamBlue[i] == bot;
            teamBlue[i].isUserControlled = active;
            teamBlue[i].SetRingVisible(active, active ? new Color(0.24f, 0.90f, 1f) : Color.clear);
        }
    }

    public Vector3 GetHoopPos(int side)
    {
        if (side == 0 && rimLeft != null) return rimLeft.position;
        if (side == 1 && rimRight != null) return rimRight.position;
        return new Vector3(side == 0 ? -10.95f : 10.95f, 3.05f, 0f);
    }

    public List<PlayerBot> GetOpponents(int team) => team == 0 ? teamRed : teamBlue;

    public Vector3 GetUserMoveVector()
    {
        float x = Input.GetAxisRaw("Horizontal");
        float z = Input.GetAxisRaw("Vertical");
        if (jsMove.sqrMagnitude > 0.01f)
        {
            x = jsMove.x;
            z = jsMove.y;
        }
        Vector3 v = new Vector3(x, 0f, z);
        return v.sqrMagnitude > 1f ? v.normalized : v;
    }

    public bool IsUserSprinting()
    {
        return jsSprint || Input.GetKey(KeyCode.LeftShift) || Input.GetKey(KeyCode.RightShift);
    }

    public PlayerBot FindBestPassTarget(PlayerBot passer)
    {
        List<PlayerBot> team = passer.teamIndex == 0 ? teamBlue : teamRed;
        Vector3 hoop = passer.GetAttackHoopPos();
        PlayerBot best = null;
        float bestScore = float.MinValue;
        for (int i = 0; i < team.Count; i++)
        {
            PlayerBot mate = team[i];
            if (mate == null || mate == passer) continue;
            float distToHoop = Vector3.Distance(mate.transform.position, hoop);
            float distToPasser = Vector3.Distance(mate.transform.position, passer.transform.position);
            float score = -distToHoop * 1.1f - Mathf.Abs(distToPasser - 6.5f) * 0.4f;
            if (score > bestScore) { bestScore = score; best = mate; }
        }
        return best;
    }

    public void OnPassCaught(PlayerBot catcher)
    {
        if (catcher != null && catcher.teamIndex == 0)
            SetUserControlled(catcher);
    }

    public bool TryInterceptShot(Vector3 ballPos, int shooterTeam)
    {
        var defenders = GetOpponents(shooterTeam);
        for (int i = 0; i < defenders.Count; i++)
        {
            PlayerBot d = defenders[i];
            if (d == null || !d.IsBlocking) continue;
            Vector3 handApex = d.transform.position + Vector3.up * 2.15f;
            if (Vector3.Distance(handApex, ballPos) < 1.05f)
                return true;
        }
        return false;
    }

    public void OnBasketScored(int team, int points, string label, bool superDunk)
    {
        if (team == 0) scoreBlue += points;
        else scoreRed += points;
        shotClock = 24f;

        Color col = superDunk ? new Color(1f, 0.80f, 0.16f) : (team == 0 ? new Color(0.28f, 0.90f, 1f) : new Color(1f, 0.36f, 0.36f));
        ShowCallout($"{label} +{points}", col);
    }

    public void TriggerRimShake(int side, float strength)
    {
        if (side == 0) rimShakeL = Mathf.Max(rimShakeL, strength);
        else rimShakeR = Mathf.Max(rimShakeR, strength);
    }

    public void TriggerNetSwish(int side, float strength)
    {
        if (side == 0) netSwishL = Mathf.Max(netSwishL, strength);
        else netSwishR = Mathf.Max(netSwishR, strength);
    }

    public void ShowCallout(string text, Color col)
    {
        if (calloutText == null) return;
        calloutText.text = text;
        calloutText.color = col;
        calloutTimer = 1.45f;
    }

    public void SpawnShockwave(Vector3 pos, Color col, float maxScale)
    {
        GameObject go = GameObject.CreatePrimitive(PrimitiveType.Sphere);
        go.name = "DunkShockwave";
        Destroy(go.GetComponent<Collider>());
        go.transform.position = pos;
        go.transform.localScale = Vector3.one * 0.25f;

        Renderer r = go.GetComponent<Renderer>();
        Material mat = Resources.Load<Material>("VFXUnlit");
        if (mat != null)
        {
            Material m = new Material(mat);
            m.color = col;
            r.material = m;
        }
        var fx = go.AddComponent<ShockwaveFX>();
        fx.Init(maxScale);
    }

    private void UpdateHoopAnimations(float udt)
    {
        if (rimLeft != null && rimShakeL > 0f)
        {
            rimShakeL = Mathf.Max(0f, rimShakeL - udt * 3.2f);
            rimLeft.localPosition = rimLeftBasePos + new Vector3(0f, Mathf.Sin(Time.unscaledTime * 48f) * 0.08f * rimShakeL, 0f);
        }
        if (rimRight != null && rimShakeR > 0f)
        {
            rimShakeR = Mathf.Max(0f, rimShakeR - udt * 3.2f);
            rimRight.localPosition = rimRightBasePos + new Vector3(0f, Mathf.Sin(Time.unscaledTime * 48f) * 0.08f * rimShakeR, 0f);
        }
        if (netLeft != null && netSwishL > 0f)
        {
            netSwishL = Mathf.Max(0f, netSwishL - udt * 2.2f);
            float w = Mathf.Sin(Time.unscaledTime * 28f) * 18f * netSwishL;
            netLeft.localRotation = netLeftBaseRot * Quaternion.Euler(w, 0f, w * 0.6f);
        }
        if (netRight != null && netSwishR > 0f)
        {
            netSwishR = Mathf.Max(0f, netSwishR - udt * 2.2f);
            float w = Mathf.Sin(Time.unscaledTime * 28f) * 18f * netSwishR;
            netRight.localRotation = netRightBaseRot * Quaternion.Euler(w, 0f, w * 0.6f);
        }
    }

    private void UpdateClocksAndHUD(float udt)
    {
        float dt = Time.deltaTime;
        matchClock = Mathf.Max(0f, matchClock - dt);
        shotClock = Mathf.Max(0f, shotClock - dt);
        if (shotClock <= 0f)
        {
            int nextTeam = (ball != null && ball.holder != null && ball.holder.teamIndex == 0) ? 1 : 0;
            ShowCallout("SHOT CLOCK!", new Color(1f, 0.45f, 0.25f));
            ResetPositionsForTipOff(nextTeam);
        }
        if (matchClock <= 0f)
        {
            string win = scoreBlue >= scoreRed ? "BLUE WINS!" : "RED WINS!";
            ShowCallout(win, new Color(1f, 0.85f, 0.20f));
            matchClock = 120f;
            scoreBlue = 0;
            scoreRed = 0;
            ResetPositionsForTipOff(0);
        }

        if (scoreText != null)
            scoreText.text = $"BLUE  {scoreBlue}   :   {scoreRed}  RED";

        if (clockText != null)
        {
            int mins = Mathf.FloorToInt(matchClock / 60f);
            int secs = Mathf.FloorToInt(matchClock % 60f);
            clockText.text = $"{mins}:{secs:00}   |   SHOT {Mathf.CeilToInt(shotClock):00}";
        }

        if (calloutTimer > 0f)
        {
            calloutTimer -= udt;
            if (calloutTimer <= 0f && calloutText != null) calloutText.text = "";
        }
    }

    // ==================== WEBGL / GAMEPAD JS BRIDGE ====================

    public void JsSetMove(string xy)
    {
        if (string.IsNullOrEmpty(xy)) { jsMove = Vector2.zero; return; }
        string[] parts = xy.Split(',');
        if (parts.Length >= 2 && float.TryParse(parts[0], System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out float x)
            && float.TryParse(parts[1], System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out float y))
        {
            jsMove = Vector2.ClampMagnitude(new Vector2(x, y), 1f);
            jsSprint = jsMove.magnitude > 0.82f;
        }
    }

    public void JsPlay() => OnPlayClicked();
    public void JsShootDown() => BeginShootOrDunkCharge();
    public void JsShootUp() => ReleaseShootOrDunkCharge();
    public void JsDunkDown() => BeginDunkAction();
    public void JsDunkUp() { if (isChargingDunk) ReleaseDunkCharge(); }
    public void JsPassOrSwitch() => DoPassOrSwitch();
    public void JsCombo() => DoDribbleCombo();
    public void JsResetMatch() => ResetPositionsForTipOff(0);

    // ==================== CLEAN MINIMAL RUNTIME UI ====================

    private void BuildRuntimeUI()
    {
        GameObject cGo = new GameObject("RuntimeCanvas");
        mainCanvas = cGo.AddComponent<Canvas>();
        mainCanvas.renderMode = RenderMode.ScreenSpaceOverlay;
        CanvasScaler scaler = cGo.AddComponent<CanvasScaler>();
        scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
        scaler.referenceResolution = new Vector2(1280f, 720f);
        scaler.matchWidthOrHeight = 0.5f;
        cGo.AddComponent<GraphicRaycaster>();

        if (FindFirstObjectByType<UnityEngine.EventSystems.EventSystem>() == null)
        {
            GameObject es = new GameObject("EventSystem");
            es.AddComponent<UnityEngine.EventSystems.EventSystem>();
            es.AddComponent<UnityEngine.EventSystems.StandaloneInputModule>();
        }

        // 1. MAIN MENU (Lean & Iconic: Title + Play button only, NO credits, NO bloat!)
        menuPanel = new GameObject("MainMenuPanel");
        menuPanel.transform.SetParent(mainCanvas.transform, false);
        RectTransform mRt = menuPanel.AddComponent<RectTransform>();
        mRt.anchorMin = Vector2.zero; mRt.anchorMax = Vector2.one; mRt.offsetMin = Vector2.zero; mRt.offsetMax = Vector2.zero;
        menuGroup = menuPanel.AddComponent<CanvasGroup>();

        Text title = MakeText(menuPanel.transform, "Title", "A WORLD OF\nBASKETBOTS", 58, Color.white, new Vector2(-285f, 110f), new Vector2(600f, 160f), TextAnchor.MiddleLeft);
        title.fontStyle = FontStyle.Bold;

        MakeText(menuPanel.transform, "Subtitle", "5V5 DIGITAL BASKETBALL", 18, new Color(0.55f, 0.85f, 1f), new Vector2(-285f, 15f), new Vector2(600f, 36f), TextAnchor.MiddleLeft);

        GameObject playBtnGo = MakePanel(menuPanel.transform, "PlayButton", new Vector2(0.5f, 0.5f), new Vector2(-440f, -72f), new Vector2(240f, 64f), new Color(0.12f, 0.58f, 1f, 0.96f));
        Button playBtn = playBtnGo.AddComponent<Button>();
        playBtn.onClick.AddListener(OnPlayClicked);
        Text playTxt = MakeText(playBtnGo.transform, "PlayLabel", "PLAY", 28, Color.white, Vector2.zero, new Vector2(240f, 64f), TextAnchor.MiddleCenter);
        playTxt.fontStyle = FontStyle.Bold;

        // 2. ANIMATED "MADE BY GAME SCIENTISTS" LOADING SCREEN (Zero Unity Logo)
        loadingPanel = MakePanel(mainCanvas.transform, "LoadingPanel", new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(1600f, 1000f), new Color(0.03f, 0.04f, 0.08f, 1f));
        loadingGroup = loadingPanel.AddComponent<CanvasGroup>();
        MakeText(loadingPanel.transform, "MadeBy", "MADE BY GAME SCIENTISTS", 28, new Color(0.84f, 0.92f, 1f), new Vector2(0f, 26f), new Vector2(700f, 50f), TextAnchor.MiddleCenter).fontStyle = FontStyle.Bold;
        GameObject barBg = MakePanel(loadingPanel.transform, "LoadBarBg", new Vector2(0.5f, 0.5f), new Vector2(0f, -26f), new Vector2(360f, 10f), new Color(0.15f, 0.20f, 0.30f, 1f));
        GameObject barFillGo = MakePanel(barBg.transform, "LoadBarFill", new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(360f, 10f), new Color(0.22f, 0.85f, 1f, 1f));
        loadingBarFill = barFillGo.GetComponent<Image>();
        loadingBarFill.type = Image.Type.Filled;
        loadingBarFill.fillMethod = Image.FillMethod.Horizontal;
        loadingBarFill.fillAmount = 0f;
        loadingPanel.SetActive(false);

        // 3. MINIMAL 5V5 GAMEPLAY HUD
        hudPanel = new GameObject("GameplayHUD");
        hudPanel.transform.SetParent(mainCanvas.transform, false);
        RectTransform hRt = hudPanel.AddComponent<RectTransform>();
        hRt.anchorMin = Vector2.zero; hRt.anchorMax = Vector2.one; hRt.offsetMin = Vector2.zero; hRt.offsetMax = Vector2.zero;

        GameObject sb = MakePanel(hudPanel.transform, "Scoreboard", new Vector2(0.5f, 1f), new Vector2(0f, -34f), new Vector2(400f, 54f), new Color(0.05f, 0.08f, 0.14f, 0.82f));
        scoreText = MakeText(sb.transform, "ScoreText", "BLUE  0   :   0  RED", 22, Color.white, new Vector2(0f, 10f), new Vector2(390f, 28f), TextAnchor.MiddleCenter);
        scoreText.fontStyle = FontStyle.Bold;
        clockText = MakeText(sb.transform, "ClockText", "2:00   |   SHOT 24", 13, new Color(0.68f, 0.82f, 0.96f), new Vector2(0f, -14f), new Vector2(390f, 22f), TextAnchor.MiddleCenter);

        calloutText = MakeText(hudPanel.transform, "Callout", "", 34, Color.white, new Vector2(0f, 195f), new Vector2(680f, 60f), TextAnchor.MiddleCenter);
        calloutText.fontStyle = FontStyle.Bold;

        // Slow-Mo Charge Bar + Limited Time Window Bar
        chargeBarRoot = MakePanel(hudPanel.transform, "ChargeBarRoot", new Vector2(0.5f, 0.5f), new Vector2(0f, -165f), new Vector2(300f, 52f), new Color(0.04f, 0.06f, 0.12f, 0.88f));
        chargeBarLabel = MakeText(chargeBarRoot.transform, "ChargeLabel", "SHOT CHARGE", 13, Color.white, new Vector2(0f, 15f), new Vector2(280f, 20f), TextAnchor.MiddleCenter);
        chargeBarLabel.fontStyle = FontStyle.Bold;

        GameObject meterBg = MakePanel(chargeBarRoot.transform, "MeterBg", new Vector2(0.5f, 0.5f), new Vector2(0f, -4f), new Vector2(264f, 14f), new Color(0.16f, 0.20f, 0.28f, 1f));
        // Sweet spot indicator zone (66%..88%)
        MakePanel(meterBg.transform, "SweetZone", new Vector2(0.5f, 0.5f), new Vector2(71f, 0f), new Vector2(58f, 14f), new Color(0.20f, 0.95f, 0.45f, 0.35f));
        GameObject meterFillGo = MakePanel(meterBg.transform, "MeterFill", new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(264f, 14f), new Color(1f, 0.65f, 0.14f, 1f));
        chargeBarFill = meterFillGo.GetComponent<Image>();
        chargeBarFill.type = Image.Type.Filled;
        chargeBarFill.fillMethod = Image.FillMethod.Horizontal;

        GameObject timerFillGo = MakePanel(chargeBarRoot.transform, "TimerFill", new Vector2(0.5f, 0.5f), new Vector2(0f, -19f), new Vector2(264f, 4f), new Color(0.30f, 0.88f, 1f, 0.9f));
        chargeTimerFill = timerFillGo.GetComponent<Image>();
        chargeTimerFill.type = Image.Type.Filled;
        chargeTimerFill.fillMethod = Image.FillMethod.Horizontal;
        chargeBarRoot.SetActive(false);

        MakeText(hudPanel.transform, "Hints", "WASD Move  |  Shift Sprint  |  Hold Space Slow-Mo Shot  |  E/V Dunk  |  Q/C Dribble Combo  |  F Pass/Switch", 13, new Color(0.82f, 0.88f, 0.96f, 0.80f), new Vector2(0f, -334f), new Vector2(1180f, 26f), TextAnchor.MiddleCenter);
        hudPanel.SetActive(false);
    }

    private void ShowChargeBar(string label, bool show)
    {
        if (chargeBarRoot != null) chargeBarRoot.SetActive(show);
        if (chargeBarLabel != null && !string.IsNullOrEmpty(label)) chargeBarLabel.text = label;
    }

    private static GameObject MakePanel(Transform parent, string name, Vector2 anchor, Vector2 pos, Vector2 size, Color col)
    {
        GameObject go = new GameObject(name);
        go.transform.SetParent(parent, false);
        RectTransform rt = go.AddComponent<RectTransform>();
        rt.anchorMin = anchor; rt.anchorMax = anchor; rt.pivot = new Vector2(0.5f, 0.5f);
        rt.anchoredPosition = pos;
        rt.sizeDelta = size;
        Image img = go.AddComponent<Image>();
        img.color = col;
        return go;
    }

    private static Text MakeText(Transform parent, string name, string content, int fontSize, Color col, Vector2 pos, Vector2 size, TextAnchor align)
    {
        GameObject go = new GameObject(name);
        go.transform.SetParent(parent, false);
        RectTransform rt = go.AddComponent<RectTransform>();
        rt.anchorMin = new Vector2(0.5f, 0.5f); rt.anchorMax = new Vector2(0.5f, 0.5f);
        rt.anchoredPosition = pos;
        rt.sizeDelta = size;
        Text t = go.AddComponent<Text>();
        t.font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
        t.text = content;
        t.fontSize = fontSize;
        t.color = col;
        t.alignment = align;
        t.horizontalOverflow = HorizontalWrapMode.Overflow;
        return t;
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

public class ShockwaveFX : MonoBehaviour
{
    private float maxScale = 3f;
    private float elapsed;
    private const float Duration = 0.36f;

    public void Init(float scale) => maxScale = scale;

    private void Update()
    {
        elapsed += Time.unscaledDeltaTime;
        float t = Mathf.Clamp01(elapsed / Duration);
        float s = Mathf.Lerp(0.25f, maxScale, 1f - Mathf.Pow(1f - t, 3f));
        transform.localScale = Vector3.one * s;
        if (t >= 1f) Destroy(gameObject);
    }
}
