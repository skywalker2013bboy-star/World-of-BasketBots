using UnityEngine;

public enum CameraMode
{
    MainMenuHero,
    TransitionSweep,
    BroadcastPlay,
    SlowMoShot,
    SlowMoDunk
}

/// <summary>
/// Polished multi-mode arena camera:
/// - MainMenuHero: low-angle hero close-up of the stickman spinning the basketball
/// - TransitionSweep: silky cubic-eased sweep up into 5v5 broadcast angle
/// - BroadcastPlay: smooth ball-tracking broadcast camera
/// - SlowMoShot / SlowMoDunk: dynamic dramatic zoom + punchy rim-slam screen shake
/// </summary>
public class BasketCamera : MonoBehaviour
{
    public CameraMode mode = CameraMode.MainMenuHero;
    public Transform target;
    public Transform heroBot;

    private Vector3 sweepStartPos;
    private Quaternion sweepStartRot;
    private float sweepT;
    private float shakeAmt;
    private Vector3 currentLookAt = new Vector3(0f, 1.2f, 0f);
    private Camera cam;

    private void Awake()
    {
        cam = GetComponent<Camera>();
    }

    public void SnapToMenuHero(Transform hero)
    {
        heroBot = hero;
        mode = CameraMode.MainMenuHero;
        if (hero != null)
        {
            Vector3 pos = hero.position + new Vector3(0.45f, 1.32f, -3.45f);
            Vector3 look = hero.position + new Vector3(-0.35f, 1.08f, 0f);
            transform.position = pos;
            transform.LookAt(look);
            currentLookAt = look;
        }
        if (cam != null) cam.fieldOfView = 38f;
    }

    public void BeginSweepToPlay()
    {
        sweepStartPos = transform.position;
        sweepStartRot = transform.rotation;
        sweepT = 0f;
        mode = CameraMode.TransitionSweep;
    }

    public void AddShake(float amount)
    {
        shakeAmt = Mathf.Min(0.85f, shakeAmt + amount);
    }

    private void LateUpdate()
    {
        float udt = Time.unscaledDeltaTime;
        if (udt <= 0f) return;

        Vector3 desiredPos;
        Vector3 desiredLook;
        float desiredFov = 42f;

        if (mode == CameraMode.MainMenuHero && heroBot != null)
        {
            float drift = Mathf.Sin(Time.unscaledTime * 0.55f) * 0.28f;
            desiredPos = heroBot.position + new Vector3(0.48f + drift, 1.30f, -3.55f);
            desiredLook = heroBot.position + new Vector3(-0.38f, 1.05f, 0f);
            desiredFov = 38f;
            transform.position = Vector3.Lerp(transform.position, desiredPos, 1f - Mathf.Exp(-5f * udt));
            currentLookAt = Vector3.Lerp(currentLookAt, desiredLook, 1f - Mathf.Exp(-6f * udt));
            transform.LookAt(currentLookAt);
        }
        else if (mode == CameraMode.TransitionSweep)
        {
            sweepT = Mathf.Clamp01(sweepT + udt * 1.15f);
            float ease = 1f - Mathf.Pow(1f - sweepT, 3f);
            Vector3 playPos = new Vector3(0f, 10.8f, -17.2f);
            Quaternion playRot = Quaternion.LookRotation(new Vector3(0f, 1.2f, 0f) - playPos);
            transform.position = Vector3.Lerp(sweepStartPos, playPos, ease);
            transform.rotation = Quaternion.Slerp(sweepStartRot, playRot, ease);
            desiredFov = Mathf.Lerp(38f, 43f, ease);
            if (sweepT >= 1f)
            {
                mode = CameraMode.BroadcastPlay;
                currentLookAt = new Vector3(0f, 1.2f, 0f);
            }
        }
        else
        {
            Vector3 focus = target != null ? target.position : Vector3.zero;
            float clampedX = Mathf.Clamp(focus.x * 0.58f, -7.2f, 7.2f);
            float clampedZ = Mathf.Clamp(focus.z * 0.30f, -2.5f, 2.5f);

            if (mode == CameraMode.SlowMoDunk)
            {
                // Dramatic low-angle dynamic dunk zoom!
                desiredPos = new Vector3(Mathf.Clamp(focus.x * 0.78f, -8.8f, 8.8f), 4.6f, -9.8f + clampedZ * 0.5f);
                desiredLook = new Vector3(focus.x, Mathf.Max(2.0f, focus.y), focus.z);
                desiredFov = 34f;
            }
            else if (mode == CameraMode.SlowMoShot)
            {
                // Subtle cinematic focus zoom during slow-mo shot charge
                desiredPos = new Vector3(clampedX * 1.05f, 8.8f, -14.2f + clampedZ);
                desiredLook = new Vector3(focus.x * 0.72f, 1.8f, focus.z * 0.45f);
                desiredFov = 37f;
            }
            else
            {
                desiredPos = new Vector3(clampedX, 10.8f, -17.2f + clampedZ);
                desiredLook = new Vector3(focus.x * 0.55f, 1.2f, focus.z * 0.35f);
                desiredFov = 43f;
            }

            float posLerp = 1f - Mathf.Exp(-6.5f * udt);
            transform.position = Vector3.Lerp(transform.position, desiredPos, posLerp);
            currentLookAt = Vector3.Lerp(currentLookAt, desiredLook, 1f - Mathf.Exp(-8f * udt));

            if (shakeAmt > 0.001f)
            {
                Vector3 offset = Random.insideUnitSphere * shakeAmt;
                transform.position += offset;
                shakeAmt = Mathf.Max(0f, shakeAmt - udt * 2.4f);
            }

            transform.LookAt(currentLookAt);
        }

        if (cam != null)
            cam.fieldOfView = Mathf.Lerp(cam.fieldOfView, desiredFov, 1f - Mathf.Exp(-7f * udt));
    }
}
