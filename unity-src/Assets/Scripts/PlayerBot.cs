using UnityEngine;

/// <summary>
/// 5v5 Stickman Bot controller:
/// - Applies each player's unique colored scarf while keeping the cel-shaded white head, black eye slit, and sleek stick body
/// - Fluid movement, sprint, dribble combos (Crossover, Behind-the-Back, Spin Move) with ankle-breaker separation
/// - Run-up jump into slow-mo charged dunk
/// - Smart 5v5 AI for teammates and opponents
/// </summary>
public class PlayerBot : MonoBehaviour
{
    public int teamIndex;       // 0 = Blue/Cool Team (attacks +X), 1 = Red/Warm Team (attacks -X)
    public int slotIndex;       // 0..4
    public Color scarfColor = Color.cyan;
    public bool isUserControlled;
    public Vector3 formationAnchor;
    public BotSkeletonAnimator animator;

    private float baseSpeed = 6.2f;
    private float sprintSpeed = 8.4f;
    private Vector3 currentVel;
    private float ankleStunTimer;

    // Dribble combos
    private DribbleComboType activeCombo = DribbleComboType.None;
    private float comboTimer;
    private float comboDuration = 0.38f;
    private float comboCooldown;
    private int nextComboIndex;
    private Vector3 comboBurstDir;

    // Shooting & blocking
    private float shootPoseTimer;
    private float blockTimer;
    private float stealCooldown;

    // Run-up jump into slow-mo charged dunk
    private bool isDunking;
    private bool dunkWaitingForCharge;
    private bool dunkSlamExecuted;
    private Vector3 dunkStartPos;
    private Vector3 dunkRimPos;
    private float dunkT;
    private float dunkQuality = 0.85f;

    // AI timers
    private float aiDecisionTimer;
    private float aiShootHoldTimer;

    // Subtle ground selection ring
    private GameObject ringObj;
    private Renderer ringRenderer;

    public DribbleComboType ActiveCombo => activeCombo;
    public float ComboProgress => comboDuration > 0.001f ? Mathf.Clamp01(1f - comboTimer / comboDuration) : 0f;
    public bool IsDunking => isDunking;
    public bool IsWaitingDunkCharge => isDunking && dunkWaitingForCharge;
    public bool IsBlocking => blockTimer > 0f;

    public void Init(int team, int slot, Color scarf, Vector3 anchor)
    {
        teamIndex = team;
        slotIndex = slot;
        scarfColor = scarf;
        formationAnchor = anchor;
        animator = GetComponent<BotSkeletonAnimator>();
        if (animator == null) animator = gameObject.AddComponent<BotSkeletonAnimator>();
        animator.EnsureInitialized();

        ApplyScarfColor();
        BuildSelectionRing();
    }

    private void ApplyScarfColor()
    {
        Renderer[] renderers = GetComponentsInChildren<Renderer>(true);
        foreach (Renderer r in renderers)
        {
            if (r == null) continue;
            string n = r.gameObject.name;
            bool isScarf = (n.Contains("ScarfWrap") || n.Contains("ScarfTail") || n.Contains("ScarfKnot")) && !n.Contains("Outline");
            if (!isScarf) continue;

            Material inst = new Material(r.sharedMaterial);
            if (inst.HasProperty("_BaseColor")) inst.SetColor("_BaseColor", scarfColor);
            if (inst.HasProperty("_Color")) inst.SetColor("_Color", scarfColor);
            r.material = inst;
        }
    }

    private void BuildSelectionRing()
    {
        if (ringObj != null) return;
        ringObj = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
        ringObj.name = "GroundRing";
        Destroy(ringObj.GetComponent<Collider>());
        ringObj.transform.SetParent(transform, false);
        ringObj.transform.localPosition = new Vector3(0f, 0.025f, 0f);
        ringObj.transform.localScale = new Vector3(0.92f, 0.01f, 0.92f);

        ringRenderer = ringObj.GetComponent<Renderer>();
        Material mat = Resources.Load<Material>("VFXUnlit");
        if (mat != null)
        {
            Material m = new Material(mat);
            m.color = scarfColor;
            ringRenderer.material = m;
        }
        ringObj.SetActive(false);
    }

    public void SetRingVisible(bool visible, Color col)
    {
        if (ringObj == null) return;
        ringObj.SetActive(visible);
        if (visible && ringRenderer != null && ringRenderer.material != null)
            ringRenderer.material.color = col;
    }

    public bool HasBall()
    {
        return BasketGameManager.Instance != null
            && BasketGameManager.Instance.ball != null
            && BasketGameManager.Instance.ball.holder == this;
    }

    public Vector3 GetAttackHoopPos()
    {
        if (BasketGameManager.Instance == null) return new Vector3(teamIndex == 0 ? 10.95f : -10.95f, 3.05f, 0f);
        return BasketGameManager.Instance.GetHoopPos(teamIndex == 0 ? 1 : 0);
    }

    public void ApplyAnkleStun(float duration)
    {
        ankleStunTimer = Mathf.Max(ankleStunTimer, duration);
    }

    public void TriggerShootPose(float duration = 0.45f)
    {
        shootPoseTimer = Mathf.Max(shootPoseTimer, duration);
    }

    public void TriggerBlockJump()
    {
        if (blockTimer > 0f || isDunking) return;
        blockTimer = 0.55f;
    }

    public bool TryTriggerDribbleCombo()
    {
        if (!HasBall() || isDunking || activeCombo != DribbleComboType.None || comboCooldown > 0f)
            return false;

        DribbleComboType chosen = (DribbleComboType)((nextComboIndex % 3) + 1);
        nextComboIndex++;
        activeCombo = chosen;
        comboDuration = chosen == DribbleComboType.SpinMove ? 0.46f : 0.36f;
        comboTimer = comboDuration;
        comboCooldown = 0.55f;

        // Lateral + forward ankle-breaker burst direction
        Vector3 toHoop = GetAttackHoopPos() - transform.position;
        toHoop.y = 0f;
        Vector3 fwd = toHoop.sqrMagnitude > 0.01f ? toHoop.normalized : transform.forward;
        Vector3 right = Vector3.Cross(Vector3.up, fwd).normalized;
        float sideSign = (animator != null && animator.ActiveRightHand) ? -1f : 1f;

        if (chosen == DribbleComboType.Crossover)
            comboBurstDir = (fwd * 0.65f + right * sideSign * 0.95f).normalized;
        else if (chosen == DribbleComboType.BehindBack)
            comboBurstDir = (fwd * 0.85f + right * sideSign * 0.65f).normalized;
        else
            comboBurstDir = (fwd * 1.0f + right * sideSign * 0.35f).normalized;

        // Shake nearby defenders (ankle breaker!)
        if (BasketGameManager.Instance != null)
        {
            var opps = BasketGameManager.Instance.GetOpponents(teamIndex);
            for (int i = 0; i < opps.Count; i++)
            {
                PlayerBot d = opps[i];
                if (d == null) continue;
                if (Vector3.Distance(transform.position, d.transform.position) < 2.6f)
                    d.ApplyAnkleStun(0.55f);
            }

            string label = chosen == DribbleComboType.Crossover ? "CROSSOVER!"
                : (chosen == DribbleComboType.BehindBack ? "BEHIND THE BACK!" : "SPIN MOVE!");
            Color col = chosen == DribbleComboType.Crossover ? new Color(0.25f, 0.92f, 1f)
                : (chosen == DribbleComboType.BehindBack ? new Color(1f, 0.82f, 0.22f) : new Color(0.75f, 0.50f, 1f));
            BasketGameManager.Instance.ShowCallout(label, col);
        }

        if (animator != null) animator.SwitchDribbleHand();
        return true;
    }

    public bool CanStartRunUpDunk()
    {
        if (!HasBall() || isDunking) return false;
        Vector3 rim = GetAttackHoopPos();
        Vector3 flatToRim = new Vector3(rim.x - transform.position.x, 0f, rim.z - transform.position.z);
        return flatToRim.magnitude <= 6.2f;
    }

    public bool TryStartRunUpDunk(bool playerControlledCharge)
    {
        if (!CanStartRunUpDunk()) return false;

        isDunking = true;
        dunkSlamExecuted = false;
        dunkWaitingForCharge = playerControlledCharge;
        dunkStartPos = transform.position;
        dunkRimPos = GetAttackHoopPos();
        dunkT = 0f;
        dunkQuality = 0.85f;
        activeCombo = DribbleComboType.None;
        comboTimer = 0f;

        Vector3 face = dunkRimPos - transform.position;
        face.y = 0f;
        if (face.sqrMagnitude > 0.001f) transform.rotation = Quaternion.LookRotation(face.normalized);

        if (BasketGameManager.Instance != null && BasketGameManager.Instance.ball != null)
            BasketGameManager.Instance.ball.StartDunkFlight(this);

        return true;
    }

    public void CompleteDunkCharge(float quality)
    {
        if (!isDunking) return;
        dunkQuality = Mathf.Clamp01(quality);
        dunkWaitingForCharge = false;
    }

    public void CancelDunkIfActive()
    {
        if (!isDunking) return;
        isDunking = false;
        dunkWaitingForCharge = false;
        Vector3 p = transform.position;
        p.y = 0f;
        transform.position = p;
    }

    private void Update()
    {
        BasketGameManager gm = BasketGameManager.Instance;
        if (gm == null || gm.CurrentState != GameState.Playing)
            return;

        float dt = Time.deltaTime;
        if (dt <= 0f) return;

        if (ankleStunTimer > 0f) ankleStunTimer -= dt;
        if (comboCooldown > 0f) comboCooldown -= dt;
        if (shootPoseTimer > 0f) shootPoseTimer -= dt;
        if (blockTimer > 0f) blockTimer -= dt;
        if (stealCooldown > 0f) stealCooldown -= dt;

        // Handle active run-up dunk flight
        if (isDunking)
        {
            UpdateDunkFlight(dt, gm);
            return;
        }

        // Handle loose ball pickup
        if (gm.ball != null && gm.ball.CanPickup() && Vector3.Distance(transform.position, gm.ball.transform.position) < 1.15f)
        {
            gm.ball.AttachTo(this);
            if (teamIndex == 0) gm.SetUserControlled(this);
        }

        // Compute movement vector
        Vector3 moveInput = Vector3.zero;
        bool sprinting = false;

        if (ankleStunTimer > 0f)
        {
            moveInput = Vector3.zero;
        }
        else if (activeCombo != DribbleComboType.None)
        {
            comboTimer -= dt;
            moveInput = comboBurstDir;
            sprinting = true;
            if (comboTimer <= 0f)
            {
                activeCombo = DribbleComboType.None;
                comboTimer = 0f;
            }
        }
        else if (isUserControlled)
        {
            moveInput = gm.GetUserMoveVector();
            sprinting = gm.IsUserSprinting() && moveInput.sqrMagnitude > 0.05f;
        }
        else
        {
            moveInput = ComputeAIMove(dt, gm, out sprinting);
        }

        float targetSpeed = sprinting ? sprintSpeed : baseSpeed;
        if (activeCombo != DribbleComboType.None) targetSpeed = sprintSpeed * 1.18f;

        Vector3 desiredVel = moveInput.sqrMagnitude > 0.001f ? moveInput.normalized * targetSpeed : Vector3.zero;
        currentVel = Vector3.Lerp(currentVel, desiredVel, 1f - Mathf.Exp(-14f * dt));

        Vector3 pos = transform.position + currentVel * dt;
        pos.x = Mathf.Clamp(pos.x, -12.3f, 12.3f);
        pos.z = Mathf.Clamp(pos.z, -7.0f, 7.0f);
        pos.y = blockTimer > 0f ? Mathf.Sin((blockTimer / 0.55f) * Mathf.PI) * 1.25f : 0f;
        transform.position = pos;

        // Smooth facing
        Vector3 faceDir = currentVel.sqrMagnitude > 0.12f ? currentVel : (HasBall() ? (GetAttackHoopPos() - transform.position) : (gm.ball != null ? gm.ball.transform.position - transform.position : transform.forward));
        faceDir.y = 0f;
        if (faceDir.sqrMagnitude > 0.001f)
        {
            Quaternion targetRot = Quaternion.LookRotation(faceDir.normalized);
            transform.rotation = Quaternion.Slerp(transform.rotation, targetRot, 1f - Mathf.Exp(-14f * dt));
        }

        // Steal opportunity when close to opposing ball handler
        if (!HasBall() && stealCooldown <= 0f && gm.ball != null && gm.ball.state == BallState.Held && gm.ball.holder != null && gm.ball.holder.teamIndex != teamIndex)
        {
            float dist = Vector3.Distance(transform.position, gm.ball.holder.transform.position);
            if (dist < 0.92f && gm.ball.holder.ActiveCombo == DribbleComboType.None)
            {
                bool trySteal = isUserControlled ? Input.GetKeyDown(KeyCode.F) : (Random.value < 0.45f * dt);
                if (trySteal)
                {
                    stealCooldown = 1.4f;
                    gm.ball.AttachTo(this);
                    if (teamIndex == 0) gm.SetUserControlled(this);
                    gm.ShowCallout("STEAL!", new Color(0.28f, 0.95f, 0.58f));
                }
            }
        }

        if (animator != null)
        {
            animator.UpdateAnimation(
                currentVel.magnitude,
                sprinting,
                HasBall(),
                shootPoseTimer > 0f || (isUserControlled && gm.IsChargingShot),
                false,
                0f,
                blockTimer > 0f,
                activeCombo,
                ComboProgress,
                dt
            );
        }
    }

    private void UpdateDunkFlight(float dt, BasketGameManager gm)
    {
        // Advance run-up & leap; while waiting for player's slow-mo dunk charge, glide smoothly up toward apex!
        float flightRate = dunkWaitingForCharge ? 0.55f : 1.95f;
        dunkT = Mathf.Clamp01(dunkT + dt * flightRate);

        // Hold right near apex (0.58) if still charging slow-mo dunk bar
        if (dunkWaitingForCharge && dunkT > 0.58f)
            dunkT = 0.58f;

        Vector3 landSpot = dunkRimPos - (dunkRimPos - dunkStartPos).normalized * 0.72f;
        landSpot.y = 0f;

        Vector3 horiz = Vector3.Lerp(dunkStartPos, landSpot, dunkT);
        float arcY = Mathf.Sin(dunkT * Mathf.PI) * 2.25f;
        transform.position = new Vector3(horiz.x, Mathf.Max(0f, arcY), horiz.z);

        Vector3 toRim = dunkRimPos - transform.position;
        toRim.y = 0f;
        if (toRim.sqrMagnitude > 0.001f)
            transform.rotation = Quaternion.LookRotation(toRim.normalized);

        if (animator != null)
            animator.UpdateAnimation(8f, true, true, false, true, dunkT, false, DribbleComboType.None, 0f, dt);

        // Slam at 0.72 through the arc!
        if (!dunkSlamExecuted && !dunkWaitingForCharge && dunkT >= 0.72f)
        {
            dunkSlamExecuted = true;
            int hoopSide = dunkRimPos.x > 0f ? 1 : 0;
            bool madeIt = dunkQuality >= 0.25f;

            if (madeIt)
            {
                bool superSlam = dunkQuality >= 0.72f;
                gm.TriggerRimShake(hoopSide, superSlam ? 1.35f : 0.9f);
                gm.TriggerNetSwish(hoopSide, superSlam ? 1.4f : 1.0f);
                gm.SpawnShockwave(dunkRimPos, superSlam ? new Color(1f, 0.76f, 0.16f) : scarfColor, superSlam ? 3.8f : 2.6f);
                if (gm.basketCam != null) gm.basketCam.AddShake(superSlam ? 0.55f : 0.30f);
                if (gm.ball != null) gm.ball.DropThroughNet(dunkRimPos);
                gm.OnBasketScored(teamIndex, 2, superSlam ? "RIM SHAKER!" : "SLAM DUNK!", superSlam);
            }
            else
            {
                gm.TriggerRimShake(hoopSide, 1.0f);
                gm.ShowCallout("CLANKED DUNK!", new Color(1f, 0.42f, 0.30f));
                if (gm.ball != null)
                    gm.ball.LaunchLoose(dunkRimPos + Vector3.up * 0.25f, new Vector3(-Mathf.Sign(dunkRimPos.x) * 3.5f, 4.5f, Random.Range(-2f, 2f)));
            }
        }

        if (dunkT >= 1f && !dunkWaitingForCharge)
        {
            isDunking = false;
            Vector3 p = transform.position;
            p.y = 0f;
            transform.position = p;
        }
    }

    private Vector3 ComputeAIMove(float dt, BasketGameManager gm, out bool sprinting)
    {
        sprinting = false;
        if (gm.ball == null) return Vector3.zero;

        // 1. Chase loose ball if closest on team
        if (gm.ball.state == BallState.Loose)
        {
            Vector3 toBall = gm.ball.transform.position - transform.position;
            toBall.y = 0f;
            if (toBall.magnitude < 5.5f)
            {
                sprinting = true;
                return toBall;
            }
        }

        // 2. If THIS AI bot has the ball: drive, combo, pass, dunk, or shoot!
        if (HasBall())
        {
            Vector3 rim = GetAttackHoopPos();
            Vector3 toRim = rim - transform.position;
            toRim.y = 0f;
            float dist = toRim.magnitude;

            aiDecisionTimer -= dt;
            if (aiDecisionTimer <= 0f)
            {
                aiDecisionTimer = Random.Range(0.55f, 1.15f);

                // Close enough for a dunk!
                if (dist < 4.4f && Random.value < 0.52f)
                {
                    if (TryStartRunUpDunk(false))
                    {
                        CompleteDunkCharge(Random.Range(0.55f, 0.95f));
                        return Vector3.zero;
                    }
                }
                // Pull-up jump shot
                if (dist < 8.8f && Random.value < 0.44f)
                {
                    gm.ExecuteAIShot(this);
                    return Vector3.zero;
                }
                // Dribble combo to shake defender
                if (dist < 8.5f && Random.value < 0.28f)
                {
                    TryTriggerDribbleCombo();
                    return toRim;
                }
                // Pass to open teammate
                if (Random.value < 0.35f)
                {
                    PlayerBot mate = gm.FindBestPassTarget(this);
                    if (mate != null)
                    {
                        gm.ball.StartPass(this, mate, 1.0f);
                        return Vector3.zero;
                    }
                }
            }

            sprinting = dist > 5.0f;
            return toRim + new Vector3(0f, 0f, Mathf.Sin(Time.time * 1.8f + slotIndex) * 1.6f);
        }

        // 3. Team on offense: space the floor cleanly around formation anchor shifted toward attack hoop
        bool teamHasBall = gm.ball.holder != null && gm.ball.holder.teamIndex == teamIndex;
        if (teamHasBall)
        {
            float attackSign = teamIndex == 0 ? 1f : -1f;
            Vector3 spot = new Vector3(
                Mathf.Clamp(formationAnchor.x + attackSign * 4.2f, -10.5f, 10.5f),
                0f,
                Mathf.Clamp(formationAnchor.z + Mathf.Sin(Time.time * 0.9f + slotIndex * 1.7f) * 1.4f, -6.2f, 6.2f)
            );
            Vector3 delta = spot - transform.position;
            delta.y = 0f;
            sprinting = delta.magnitude > 4.0f;
            return delta.magnitude > 0.55f ? delta : Vector3.zero;
        }

        // 4. Team on defense: guard matched opponent between them and our own hoop!
        var opps = gm.GetOpponents(teamIndex);
        if (slotIndex < opps.Count && opps[slotIndex] != null)
        {
            PlayerBot mark = opps[slotIndex];
            Vector3 ownHoop = gm.GetHoopPos(teamIndex == 0 ? 0 : 1);
            Vector3 guardPos = Vector3.Lerp(mark.transform.position, ownHoop, 0.22f);
            guardPos.y = 0f;
            Vector3 delta = guardPos - transform.position;
            delta.y = 0f;
            sprinting = delta.magnitude > 3.2f || mark.HasBall();

            // Contest shot when opponent shoots nearby
            if (gm.ball.state == BallState.Shooting && Vector3.Distance(transform.position, gm.ball.transform.position) < 2.6f)
                TriggerBlockJump();

            return delta.magnitude > 0.45f ? delta : Vector3.zero;
        }

        return Vector3.zero;
    }
}
