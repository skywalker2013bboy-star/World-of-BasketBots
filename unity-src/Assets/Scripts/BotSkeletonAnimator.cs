using UnityEngine;

public enum DribbleComboType
{
    None = 0,
    Crossover = 1,
    BehindBack = 2,
    SpinMove = 3
}

/// <summary>
/// Fluid procedural animator for the cel-shaded 3D StickmanBot rig.
/// Caches each joint's FBX rest rotation on Awake so axis-conversion never breaks poses,
/// and smoothly Slerps every joint for fluid movement across dribbling combos, shots, dunks, and menu spin.
/// </summary>
public class BotSkeletonAnimator : MonoBehaviour
{
    private Transform pelvis;
    private Transform torso;
    private Transform head;
    private Transform scarfJoint;
    private Transform hipL, hipR;
    private Transform kneeL, kneeR;
    private Transform shL, shR;
    private Transform elL, elR;
    private Transform handL, handR;

    private Quaternion restTorso = Quaternion.identity;
    private Quaternion restHead = Quaternion.identity;
    private Quaternion restScarf = Quaternion.identity;
    private Quaternion restHipL = Quaternion.identity;
    private Quaternion restHipR = Quaternion.identity;
    private Quaternion restKneeL = Quaternion.identity;
    private Quaternion restKneeR = Quaternion.identity;
    private Quaternion restShL = Quaternion.identity;
    private Quaternion restShR = Quaternion.identity;
    private Quaternion restElL = Quaternion.identity;
    private Quaternion restElR = Quaternion.identity;
    private Vector3 restPelvisLocalPos;
    private bool initialized;

    private float runCycle;
    private float dribbleCycle;
    private float menuSpinTime;
    private float comboSpinAngle;
    private bool activeRightHand = true;

    public bool ActiveRightHand => activeRightHand;
    public float DribblePhase => dribbleCycle;

    private void Awake()
    {
        EnsureInitialized();
    }

    public void EnsureInitialized()
    {
        if (initialized) return;
        initialized = true;

        pelvis = FindRec(transform, "Pelvis");
        torso = FindRec(transform, "Torso");
        head = FindRec(transform, "Head");
        scarfJoint = FindRec(transform, "ScarfJoint");
        hipL = FindRec(transform, "HipL");
        hipR = FindRec(transform, "HipR");
        kneeL = FindRec(transform, "KneeL");
        kneeR = FindRec(transform, "KneeR");
        shL = FindRec(transform, "ShoulderL");
        shR = FindRec(transform, "ShoulderR");
        elL = FindRec(transform, "ElbowL");
        elR = FindRec(transform, "ElbowR");
        handL = FindRec(transform, "HandL");
        handR = FindRec(transform, "HandR");

        if (pelvis != null) restPelvisLocalPos = pelvis.localPosition;
        if (torso != null) restTorso = torso.localRotation;
        if (head != null) restHead = head.localRotation;
        if (scarfJoint != null) restScarf = scarfJoint.localRotation;
        if (hipL != null) restHipL = hipL.localRotation;
        if (hipR != null) restHipR = hipR.localRotation;
        if (kneeL != null) restKneeL = kneeL.localRotation;
        if (kneeR != null) restKneeR = kneeR.localRotation;
        if (shL != null) restShL = shL.localRotation;
        if (shR != null) restShR = shR.localRotation;
        if (elL != null) restElL = elL.localRotation;
        if (elR != null) restElR = elR.localRotation;
    }

    public void SwitchDribbleHand()
    {
        activeRightHand = !activeRightHand;
    }

    public Vector3 GetSpinHandWorldPos()
    {
        EnsureInitialized();
        if (handR != null)
            return handR.position + Vector3.up * 0.165f;
        return transform.position + transform.right * 0.24f + transform.forward * 0.22f + Vector3.up * 1.56f;
    }

    public Vector3 GetActiveHandWorldPos()
    {
        EnsureInitialized();
        Transform h = activeRightHand ? handR : handL;
        if (h != null) return h.position;
        float side = activeRightHand ? 0.22f : -0.22f;
        return transform.position + transform.right * side + transform.forward * 0.28f + Vector3.up * 0.95f;
    }

    public float GetDribbleBounceNormalized()
    {
        // Smooth 0..1 bounce wave (0 = hitting court floor, 1 = in hand)
        return Mathf.Abs(Mathf.Sin(dribbleCycle));
    }

    public void UpdateMenuSpinPose(float dt)
    {
        EnsureInitialized();
        menuSpinTime += dt;
        float damp = 1f - Mathf.Exp(-12f * dt);

        float breath = Mathf.Sin(menuSpinTime * 2.4f);
        float sway = Mathf.Sin(menuSpinTime * 1.5f);

        if (pelvis != null)
            pelvis.localPosition = Vector3.Lerp(pelvis.localPosition, restPelvisLocalPos + new Vector3(0f, breath * 0.015f, 0f), damp);

        SlerpJoint(torso, restTorso, Quaternion.Euler(2f + breath * 1.5f, sway * 6f, -4f), damp);
        SlerpJoint(head, restHead, Quaternion.Euler(-4f + breath * 2f, -sway * 8f, sway * 3f), damp);
        SlerpJoint(scarfJoint, restScarf, Quaternion.Euler(6f + breath * 5f, sway * 10f, sway * 6f), damp);

        // Cool relaxed athletic stance
        SlerpJoint(hipL, restHipL, Quaternion.Euler(-6f, 0f, 5f), damp);
        SlerpJoint(hipR, restHipR, Quaternion.Euler(6f, 0f, -5f), damp);
        SlerpJoint(kneeL, restKneeL, Quaternion.Euler(10f, 0f, 0f), damp);
        SlerpJoint(kneeR, restKneeR, Quaternion.Euler(8f, 0f, 0f), damp);

        // Right arm raised high spinning basketball on fingertips!
        float fingerBob = Mathf.Sin(menuSpinTime * 5.2f) * 3.5f;
        SlerpJoint(shR, restShR, Quaternion.Euler(-138f + fingerBob, -12f, -22f), damp);
        SlerpJoint(elR, restElR, Quaternion.Euler(-16f - fingerBob * 0.5f, 0f, 0f), damp);

        // Left arm relaxed on hip/side
        SlerpJoint(shL, restShL, Quaternion.Euler(14f, 0f, 18f), damp);
        SlerpJoint(elL, restElL, Quaternion.Euler(-38f, 0f, 0f), damp);
    }

    public void UpdateAnimation(
        float speed,
        bool isSprinting,
        bool hasBall,
        bool isShooting,
        bool isDunking,
        float dunkProgress,
        bool isBlocking,
        DribbleComboType activeCombo,
        float comboProgress,
        float dt)
    {
        EnsureInitialized();
        float damp = 1f - Mathf.Exp(-16f * Mathf.Max(dt, 0.0001f));

        float speedNorm = Mathf.Clamp01(speed / 7.5f);
        float cycleRate = (isSprinting ? 14.5f : 10.5f) * (0.35f + speedNorm);
        if (speed > 0.12f && !isDunking)
            runCycle += dt * cycleRate;
        else
            runCycle = Mathf.Lerp(runCycle, Mathf.Round(runCycle / Mathf.PI) * Mathf.PI, dt * 6f);

        if (hasBall && !isShooting && !isDunking)
            dribbleCycle += dt * (activeCombo != DribbleComboType.None ? 14.0f : (isSprinting ? 10.5f : 7.8f));

        float stride = Mathf.Sin(runCycle) * speedNorm;
        float lift = Mathf.Abs(Mathf.Cos(runCycle)) * speedNorm;

        // Pelvis bob / crouch during combos / athletic takeoff
        float crouchY = 0f;
        if (activeCombo == DribbleComboType.Crossover || activeCombo == DribbleComboType.BehindBack)
            crouchY = -0.10f * Mathf.Sin(comboProgress * Mathf.PI);
        else if (isShooting)
            crouchY = 0.04f;
        else if (!isDunking)
            crouchY = lift * 0.045f;

        if (pelvis != null)
            pelvis.localPosition = Vector3.Lerp(pelvis.localPosition, restPelvisLocalPos + new Vector3(0f, crouchY, 0f), damp);

        // Torso lean + twist during combos & dunks
        float torsoPitch = isDunking ? Mathf.Lerp(-12f, 28f, dunkProgress) : (isShooting ? -8f : (speedNorm * (isSprinting ? 18f : 11f)));
        float torsoYaw = 0f;
        float torsoRoll = 0f;

        if (activeCombo == DribbleComboType.Crossover)
        {
            float s = Mathf.Sin(comboProgress * Mathf.PI);
            torsoPitch += 14f * s;
            torsoRoll = (activeRightHand ? -14f : 14f) * s;
            torsoYaw = (activeRightHand ? 18f : -18f) * s;
        }
        else if (activeCombo == DribbleComboType.BehindBack)
        {
            float s = Mathf.Sin(comboProgress * Mathf.PI);
            torsoPitch += 10f * s;
            torsoYaw = (activeRightHand ? -34f : 34f) * s;
        }
        else if (activeCombo == DribbleComboType.SpinMove)
        {
            comboSpinAngle = comboProgress * 360f;
            torsoYaw = comboSpinAngle;
            torsoPitch += 12f * Mathf.Sin(comboProgress * Mathf.PI);
        }
        else
        {
            comboSpinAngle = 0f;
        }

        SlerpJoint(torso, restTorso, Quaternion.Euler(torsoPitch, torsoYaw, torsoRoll), damp);
        SlerpJoint(head, restHead, Quaternion.Euler(-torsoPitch * 0.45f, -torsoYaw * 0.25f, 0f), damp);

        // Fluid dynamic scarf sway trailing velocity & jumps!
        float scarfFlutter = Mathf.Sin(Time.time * (8f + speedNorm * 12f)) * (5f + speedNorm * 12f);
        float scarfLift = speedNorm * 32f + (isDunking ? 42f : 0f) + (activeCombo != DribbleComboType.None ? 28f : 0f);
        SlerpJoint(scarfJoint, restScarf, Quaternion.Euler(scarfLift, scarfFlutter, -torsoRoll * 0.8f), damp * 0.85f);

        // Legs
        if (isDunking)
        {
            float tuck = Mathf.Sin(dunkProgress * Mathf.PI);
            SlerpJoint(hipL, restHipL, Quaternion.Euler(-38f * tuck, 0f, 8f), damp);
            SlerpJoint(hipR, restHipR, Quaternion.Euler(26f * tuck, 0f, -8f), damp);
            SlerpJoint(kneeL, restKneeL, Quaternion.Euler(58f * tuck, 0f, 0f), damp);
            SlerpJoint(kneeR, restKneeR, Quaternion.Euler(46f * tuck, 0f, 0f), damp);
        }
        else if (isShooting)
        {
            SlerpJoint(hipL, restHipL, Quaternion.Euler(-12f, 0f, 4f), damp);
            SlerpJoint(hipR, restHipR, Quaternion.Euler(8f, 0f, -4f), damp);
            SlerpJoint(kneeL, restKneeL, Quaternion.Euler(18f, 0f, 0f), damp);
            SlerpJoint(kneeR, restKneeR, Quaternion.Euler(16f, 0f, 0f), damp);
        }
        else
        {
            float hipAng = stride * (isSprinting ? 56f : 42f);
            SlerpJoint(hipL, restHipL, Quaternion.Euler(hipAng, 0f, 3f), damp);
            SlerpJoint(hipR, restHipR, Quaternion.Euler(-hipAng, 0f, -3f), damp);
            float kneeBendL = Mathf.Max(4f, -stride * 58f);
            float kneeBendR = Mathf.Max(4f, stride * 58f);
            SlerpJoint(kneeL, restKneeL, Quaternion.Euler(kneeBendL, 0f, 0f), damp);
            SlerpJoint(kneeR, restKneeR, Quaternion.Euler(kneeBendR, 0f, 0f), damp);
        }

        // Arms
        if (isDunking)
        {
            // Cock back in slow-mo, then explosive slam down!
            float slam = Mathf.SmoothStep(0f, 1f, Mathf.Clamp01((dunkProgress - 0.55f) / 0.35f));
            float shPitch = Mathf.Lerp(-165f, -55f, slam);
            SlerpJoint(shR, restShR, Quaternion.Euler(shPitch, 0f, -14f), damp);
            SlerpJoint(shL, restShL, Quaternion.Euler(shPitch * 0.88f, 0f, 18f), damp);
            SlerpJoint(elR, restElR, Quaternion.Euler(Mathf.Lerp(-35f, -8f, slam), 0f, 0f), damp);
            SlerpJoint(elL, restElL, Quaternion.Euler(Mathf.Lerp(-42f, -16f, slam), 0f, 0f), damp);
        }
        else if (isShooting)
        {
            SlerpJoint(shR, restShR, Quaternion.Euler(-146f, 0f, -10f), damp);
            SlerpJoint(shL, restShL, Quaternion.Euler(-122f, 0f, 14f), damp);
            SlerpJoint(elR, restElR, Quaternion.Euler(-22f, 0f, 0f), damp);
            SlerpJoint(elL, restElL, Quaternion.Euler(-44f, 0f, 0f), damp);
        }
        else if (isBlocking)
        {
            SlerpJoint(shR, restShR, Quaternion.Euler(-164f, 0f, -12f), damp);
            SlerpJoint(shL, restShL, Quaternion.Euler(-164f, 0f, 12f), damp);
            SlerpJoint(elR, restElR, Quaternion.Euler(-8f, 0f, 0f), damp);
            SlerpJoint(elL, restElL, Quaternion.Euler(-8f, 0f, 0f), damp);
        }
        else if (hasBall)
        {
            float pump = Mathf.Sin(dribbleCycle) * 26f;
            if (activeRightHand)
            {
                SlerpJoint(shR, restShR, Quaternion.Euler(-38f + pump, 0f, -14f), damp);
                SlerpJoint(elR, restElR, Quaternion.Euler(-48f + pump * 0.45f, 0f, 0f), damp);
                SlerpJoint(shL, restShL, Quaternion.Euler(-26f - stride * 18f, 0f, 22f), damp);
                SlerpJoint(elL, restElL, Quaternion.Euler(-44f, 0f, 0f), damp);
            }
            else
            {
                SlerpJoint(shL, restShL, Quaternion.Euler(-38f + pump, 0f, 14f), damp);
                SlerpJoint(elL, restElL, Quaternion.Euler(-48f + pump * 0.45f, 0f, 0f), damp);
                SlerpJoint(shR, restShR, Quaternion.Euler(-26f + stride * 18f, 0f, -22f), damp);
                SlerpJoint(elR, restElR, Quaternion.Euler(-44f, 0f, 0f), damp);
            }
        }
        else
        {
            SlerpJoint(shL, restShL, Quaternion.Euler(-stride * 46f, 0f, 10f), damp);
            SlerpJoint(shR, restShR, Quaternion.Euler(stride * 46f, 0f, -10f), damp);
            SlerpJoint(elL, restElL, Quaternion.Euler(-26f, 0f, 0f), damp);
            SlerpJoint(elR, restElR, Quaternion.Euler(-26f, 0f, 0f), damp);
        }
    }

    private static void SlerpJoint(Transform joint, Quaternion rest, Quaternion delta, float t)
    {
        if (joint == null) return;
        joint.localRotation = Quaternion.Slerp(joint.localRotation, rest * delta, t);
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
