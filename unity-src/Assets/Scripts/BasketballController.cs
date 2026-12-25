using UnityEngine;

public enum BallState
{
    MenuSpin,
    Held,
    Passing,
    Shooting,
    Dunking,
    Loose
}

/// <summary>
/// Solid, fluid basketball physics & animations:
/// - Menu finger-spin on hero stickman's hand
/// - Dribble squash-and-stretch synced to hand + Crossover / Behind-the-Back / Spin Move paths
/// - Parabolic shot arc, backboard bank bounce, rim collision & bounce, clean swish + net wobble
/// - Safe court-bounds containment so the ball can never get stuck or leave the arena
/// </summary>
public class BasketballController : MonoBehaviour
{
    public const float BallRadius = 0.145f;

    public BallState state = BallState.MenuSpin;
    public PlayerBot holder;
    public PlayerBot menuSpinner;
    public PlayerBot passTarget;
    public PlayerBot lastShooter;

    private Vector3 vel;
    private float pickupCooldown;
    private Vector3 baseScale = Vector3.one;

    // Parabolic shot tracking
    private Vector3 shotStart;
    private Vector3 shotRim;
    private float shotT;
    private float shotDuration;
    private float shotPeakY;
    private bool shotWillScore;
    private bool shotSwish;
    private bool shotBank;
    private int shotPoints;
    private int shotTeam;
    private bool shotScored;

    // Pass tracking
    private Vector3 passStart;
    private float passT;
    private float passDuration;

    // Trail VFX
    private TrailRenderer trail;
    private Color currentTrailColor = new Color(1f, 0.58f, 0.14f, 0.85f);

    private void Awake()
    {
        baseScale = transform.localScale;
        SetupTrail();
    }

    private void SetupTrail()
    {
        trail = GetComponent<TrailRenderer>();
        if (trail == null) trail = gameObject.AddComponent<TrailRenderer>();
        trail.time = 0.28f;
        trail.startWidth = 0.20f;
        trail.endWidth = 0.02f;
        trail.minVertexDistance = 0.06f;
        trail.emitting = false;

        Material mat = Resources.Load<Material>("VFXUnlit");
        if (mat != null) trail.material = new Material(mat);
        SetTrailColor(currentTrailColor);
    }

    public void SetTrail(bool active, Color c)
    {
        if (trail == null) return;
        currentTrailColor = c;
        SetTrailColor(c);
        trail.emitting = active;
        if (!active) trail.Clear();
    }

    private void SetTrailColor(Color c)
    {
        if (trail == null) return;
        Gradient g = new Gradient();
        g.SetKeys(
            new[] { new GradientColorKey(c, 0f), new GradientColorKey(c, 1f) },
            new[] { new GradientAlphaKey(0.85f, 0f), new GradientAlphaKey(0f, 1f) }
        );
        trail.colorGradient = g;
    }

    public void StartMenuSpin(PlayerBot spinner)
    {
        menuSpinner = spinner;
        holder = null;
        passTarget = null;
        state = BallState.MenuSpin;
        transform.localScale = baseScale;
        SetTrail(false, currentTrailColor);
    }

    public void AttachTo(PlayerBot bot)
    {
        if (bot == null) return;
        holder = bot;
        passTarget = null;
        state = BallState.Held;
        vel = Vector3.zero;
        pickupCooldown = 0.22f;
        transform.localScale = baseScale;
        SetTrail(false, currentTrailColor);
    }

    public void StartPass(PlayerBot from, PlayerBot to, float speedMult = 1f)
    {
        if (from == null || to == null) return;
        holder = null;
        passTarget = to;
        state = BallState.Passing;
        passStart = transform.position;
        passT = 0f;
        float dist = Vector3.Distance(from.transform.position, to.transform.position);
        passDuration = Mathf.Clamp(dist / (17.5f * Mathf.Max(0.5f, speedMult)), 0.16f, 0.58f);
        SetTrail(true, new Color(0.30f, 0.85f, 1f, 0.85f));
    }

    public void StartShot(PlayerBot shooter, Vector3 rimPos, bool willScore, bool swish, bool bankShot, int points, Color trailCol)
    {
        if (shooter == null) return;
        holder = null;
        passTarget = null;
        lastShooter = shooter;
        state = BallState.Shooting;

        shotStart = shooter.transform.position + Vector3.up * 1.95f + shooter.transform.forward * 0.28f;
        transform.position = shotStart;
        shotRim = rimPos;
        shotWillScore = willScore;
        shotSwish = swish;
        shotBank = bankShot;
        shotPoints = points;
        shotTeam = shooter.teamIndex;
        shotScored = false;
        shotT = 0f;

        float dist = Vector3.Distance(shotStart, rimPos);
        shotDuration = Mathf.Clamp(0.52f + dist * 0.044f, 0.55f, 1.18f);
        shotPeakY = Mathf.Max(shotStart.y, rimPos.y) + 1.45f + dist * 0.15f;

        SetTrail(true, trailCol);
    }

    public void StartDunkFlight(PlayerBot dunker)
    {
        if (dunker == null) return;
        holder = dunker;
        passTarget = null;
        lastShooter = dunker;
        state = BallState.Dunking;
        SetTrail(true, new Color(1f, 0.72f, 0.16f, 0.95f));
    }

    public void DropThroughNet(Vector3 rimPos)
    {
        holder = null;
        passTarget = null;
        state = BallState.Loose;
        transform.position = rimPos + new Vector3(0f, -0.08f, 0f);
        vel = new Vector3(Random.Range(-0.5f, 0.5f), -3.8f, Random.Range(-0.5f, 0.5f));
        pickupCooldown = 0.65f;
        SetTrail(false, currentTrailColor);
    }

    public void LaunchLoose(Vector3 pos, Vector3 velocity)
    {
        holder = null;
        passTarget = null;
        state = BallState.Loose;
        transform.position = pos;
        vel = velocity;
        pickupCooldown = 0.30f;
        SetTrail(false, currentTrailColor);
    }

    public bool CanPickup()
    {
        return state == BallState.Loose && pickupCooldown <= 0f;
    }

    private void Update()
    {
        float dt = Time.deltaTime;
        if (dt <= 0f) return;

        if (pickupCooldown > 0f) pickupCooldown -= dt;

        switch (state)
        {
            case BallState.MenuSpin:
                UpdateMenuSpin(dt);
                break;
            case BallState.Held:
                UpdateHeldDribble(dt);
                break;
            case BallState.Passing:
                UpdatePassing(dt);
                break;
            case BallState.Shooting:
                UpdateShooting(dt);
                break;
            case BallState.Dunking:
                UpdateDunking(dt);
                break;
            case BallState.Loose:
                UpdateLoose(dt);
                break;
        }
    }

    private void UpdateMenuSpin(float dt)
    {
        if (menuSpinner != null && menuSpinner.animator != null)
        {
            Vector3 target = menuSpinner.animator.GetSpinHandWorldPos();
            target.y += Mathf.Sin(Time.unscaledTime * 5.2f) * 0.014f;
            transform.position = target;
        }
        // Crisp high-speed finger spin!
        transform.Rotate(Vector3.up, 720f * Time.unscaledDeltaTime, Space.World);
        transform.Rotate(Vector3.forward, 45f * Time.unscaledDeltaTime, Space.Self);
        transform.localScale = baseScale;
    }

    private void UpdateHeldDribble(float dt)
    {
        if (holder == null)
        {
            LaunchLoose(transform.position, Vector3.up * 2f);
            return;
        }

        BotSkeletonAnimator anim = holder.animator;
        float bounce = anim != null ? anim.GetDribbleBounceNormalized() : 0.7f;
        float sideSign = (anim != null && anim.ActiveRightHand) ? 1f : -1f;

        Vector3 localOffset;
        if (holder.ActiveCombo == DribbleComboType.Crossover)
        {
            float p = holder.ComboProgress;
            float x = Mathf.Lerp(sideSign * 0.34f, -sideSign * 0.34f, p);
            float y = BallRadius + Mathf.Sin(p * Mathf.PI) * 0.14f + (1f - Mathf.Sin(p * Mathf.PI)) * 0.65f;
            localOffset = new Vector3(x, y, 0.44f);
            SetTrail(true, new Color(0.24f, 0.90f, 1f, 0.9f));
        }
        else if (holder.ActiveCombo == DribbleComboType.BehindBack)
        {
            float p = holder.ComboProgress;
            float ang = Mathf.Lerp(sideSign * 0.25f * Mathf.PI, -sideSign * 0.25f * Mathf.PI, p);
            float x = Mathf.Sin(ang) * 0.48f;
            float z = -0.34f * Mathf.Sin(p * Mathf.PI) + 0.26f * (1f - Mathf.Sin(p * Mathf.PI));
            float y = 0.56f + Mathf.Cos(p * Mathf.PI * 2f) * 0.14f;
            localOffset = new Vector3(x, y, z);
            SetTrail(true, new Color(1f, 0.78f, 0.20f, 0.9f));
        }
        else if (holder.ActiveCombo == DribbleComboType.SpinMove)
        {
            float p = holder.ComboProgress;
            float spinRad = p * Mathf.PI * 2f;
            float x = Mathf.Cos(spinRad) * 0.36f * sideSign;
            float z = Mathf.Sin(spinRad) * 0.36f + 0.16f;
            localOffset = new Vector3(x, 0.72f, z);
            SetTrail(true, new Color(0.68f, 0.45f, 1f, 0.92f));
        }
        else
        {
            if (trail != null && trail.emitting) SetTrail(false, currentTrailColor);
            float y = BallRadius + bounce * 0.82f;
            localOffset = new Vector3(sideSign * 0.32f, y, 0.36f);
        }

        Vector3 targetPos = holder.transform.TransformPoint(localOffset);
        targetPos.y = Mathf.Max(BallRadius, targetPos.y);
        transform.position = Vector3.Lerp(transform.position, targetPos, 1f - Mathf.Exp(-28f * dt));

        // Subtle squash-and-stretch when ball kisses the hardwood!
        float squash = targetPos.y < BallRadius + 0.06f ? 0.14f : 0f;
        Vector3 desiredScale = new Vector3(
            baseScale.x * (1f + squash),
            baseScale.y * (1f - squash * 1.4f),
            baseScale.z * (1f + squash)
        );
        transform.localScale = Vector3.Lerp(transform.localScale, desiredScale, 1f - Mathf.Exp(-24f * dt));

        // Crisp spin while dribbling
        transform.Rotate(holder.transform.right, 340f * dt, Space.World);
    }

    private void UpdatePassing(float dt)
    {
        if (passTarget == null)
        {
            LaunchLoose(transform.position, Vector3.up * 2f);
            return;
        }
        passT += dt / Mathf.Max(0.05f, passDuration);
        float t = Mathf.Clamp01(passT);
        Vector3 dst = passTarget.transform.position + Vector3.up * 1.05f;
        Vector3 pos = Vector3.Lerp(passStart, dst, t);
        pos.y += Mathf.Sin(t * Mathf.PI) * 0.52f;
        transform.position = pos;
        transform.localScale = baseScale;
        transform.Rotate(Vector3.right, 520f * dt, Space.Self);

        if (t >= 1f)
        {
            PlayerBot catcher = passTarget;
            AttachTo(catcher);
            if (BasketGameManager.Instance != null)
                BasketGameManager.Instance.OnPassCaught(catcher);
        }
    }

    private void UpdateShooting(float dt)
    {
        shotT += dt / Mathf.Max(0.1f, shotDuration);
        float t = Mathf.Clamp01(shotT);

        // Clean parabolic arc through shotPeakY
        Vector3 targetPoint = shotRim;
        if (shotBank && t < 0.88f)
        {
            // Bank off the glass backboard slightly behind rim
            float boardSign = shotRim.x > 0f ? 1f : -1f;
            targetPoint = shotRim + new Vector3(boardSign * 0.36f, 0.34f, 0f);
        }

        Vector3 horiz = Vector3.Lerp(shotStart, targetPoint, t);
        float arcY = 4f * (shotPeakY - Mathf.Lerp(shotStart.y, targetPoint.y, 0.5f)) * t * (1f - t);
        float y = Mathf.Lerp(shotStart.y, targetPoint.y, t) + arcY;
        transform.position = new Vector3(horiz.x, y, horiz.z);
        transform.localScale = baseScale;

        // Crisp shooter's backspin!
        transform.Rotate(Vector3.right, -540f * dt, Space.Self);

        // Defender block check near release/apex
        if (t > 0.14f && t < 0.65f && BasketGameManager.Instance != null)
        {
            if (BasketGameManager.Instance.TryInterceptShot(transform.position, shotTeam))
            {
                Vector3 deflect = (shotStart - shotRim).normalized * 5.2f + Vector3.up * 3.2f + new Vector3(0f, 0f, Random.Range(-2.5f, 2.5f));
                LaunchLoose(transform.position, deflect);
                BasketGameManager.Instance.ShowCallout("BLOCKED!", new Color(1f, 0.32f, 0.32f));
                return;
            }
        }

        if (t >= 1f && !shotScored)
        {
            shotScored = true;
            int hoopSide = shotRim.x > 0f ? 1 : 0;
            if (shotWillScore)
            {
                if (BasketGameManager.Instance != null)
                {
                    if (!shotSwish) BasketGameManager.Instance.TriggerRimShake(hoopSide, 0.45f);
                    BasketGameManager.Instance.TriggerNetSwish(hoopSide, shotSwish ? 1.0f : 0.7f);
                    string label = shotBank ? "BANK SHOT!" : (shotSwish ? "SWISH!" : "BUCKET!");
                    BasketGameManager.Instance.OnBasketScored(shotTeam, shotPoints, label, false);
                }
                DropThroughNet(shotRim);
            }
            else
            {
                // Realistic rim clank & live rebound bounce!
                if (BasketGameManager.Instance != null)
                {
                    BasketGameManager.Instance.TriggerRimShake(hoopSide, 0.85f);
                    BasketGameManager.Instance.ShowCallout("RIM OUT!", new Color(0.95f, 0.65f, 0.28f));
                }
                Vector3 outDir = (shotStart - shotRim);
                outDir.y = 0f;
                if (outDir.sqrMagnitude < 0.01f) outDir = Vector3.left;
                outDir.Normalize();
                Vector3 bounceVel = outDir * Random.Range(2.4f, 4.4f) + Vector3.up * Random.Range(3.2f, 4.8f) + new Vector3(0f, 0f, Random.Range(-2.6f, 2.6f));
                LaunchLoose(shotRim + Vector3.up * 0.12f, bounceVel);
            }
        }
    }

    private void UpdateDunking(float dt)
    {
        if (holder == null)
        {
            LaunchLoose(transform.position, Vector3.down * 2f);
            return;
        }
        Vector3 handPos = holder.animator != null
            ? holder.animator.GetActiveHandWorldPos() + Vector3.up * 0.14f
            : holder.transform.position + Vector3.up * 1.9f + holder.transform.forward * 0.35f;
        transform.position = Vector3.Lerp(transform.position, handPos, 1f - Mathf.Exp(-30f * dt));
        transform.localScale = baseScale;
        transform.Rotate(Vector3.right, 480f * dt, Space.Self);
    }

    private void UpdateLoose(float dt)
    {
        vel.y -= 16.5f * dt;
        Vector3 p = transform.position + vel * dt;

        // Court hardwood bounce with lively restitution
        if (p.y < BallRadius)
        {
            p.y = BallRadius;
            if (Mathf.Abs(vel.y) > 0.65f)
            {
                vel.y = -vel.y * 0.72f;
                vel.x *= 0.90f;
                vel.z *= 0.90f;
            }
            else
            {
                vel.y = 0f;
                vel.x *= Mathf.Exp(-2.4f * dt);
                vel.z *= Mathf.Exp(-2.4f * dt);
            }
        }

        // Safe court boundary containment (never leaves arena!)
        if (p.x < -12.6f) { p.x = -12.6f; vel.x = Mathf.Abs(vel.x) * 0.75f; }
        if (p.x >  12.6f) { p.x =  12.6f; vel.x = -Mathf.Abs(vel.x) * 0.75f; }
        if (p.z < -7.2f)  { p.z = -7.2f;  vel.z = Mathf.Abs(vel.z) * 0.75f; }
        if (p.z >  7.2f)  { p.z =  7.2f;  vel.z = -Mathf.Abs(vel.z) * 0.75f; }

        transform.position = p;
        transform.localScale = Vector3.Lerp(transform.localScale, baseScale, 1f - Mathf.Exp(-14f * dt));
        transform.Rotate(new Vector3(vel.z, 0f, -vel.x) * (160f * dt), Space.World);
    }
}
