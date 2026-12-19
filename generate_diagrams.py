import os
import matplotlib.pyplot as plt
import matplotlib.patches as patches

# Ensure output directory exists
os.makedirs("reference doc/figures", exist_ok=True)

# Common styling
plt.rcParams['font.family'] = 'sans-serif'
plt.rcParams['font.sans-serif'] = ['DejaVu Sans', 'Arial', 'Helvetica']

# ==============================================================================
# FIGURE 2.1: Workflow Comparison: Legacy Sequential vs PharmaLink Parallel
# ==============================================================================
def create_fig_2_1():
    fig, ax = plt.subplots(figsize=(10.5, 5.2), dpi=300)
    ax.set_xlim(0, 100)
    ax.set_ylim(0, 100)
    ax.axis('off')

    # Background canvas
    fig.patch.set_facecolor('#FFFFFF')
    ax.set_facecolor('#FFFFFF')

    # Title
    ax.text(50, 95, "WORKFLOW PARADIGM COMPARISON", ha='center', va='center', 
            fontsize=13, fontweight='bold', color='#0F172A')
    
    # ----------------- TOP PANEL: LEGACY SEQUENTIAL -----------------
    # Panel box
    rect_top = patches.FancyBboxPatch((3, 51), 94, 38, boxstyle="round,pad=1,rounding_size=2",
                                      facecolor='#FEF2F2', edgecolor='#F87171', linewidth=1.5)
    ax.add_patch(rect_top)
    ax.text(6, 85, "A. Legacy Sequential Medicine Hunt (O(N) Linear Time Complexity)", 
            fontsize=10.5, fontweight='bold', color='#991B1B')

    # Step boxes
    steps_top = [
        (8, 56, 15, 23, "Patient\nPrescription\n(3 Medicines)", '#FFFFFF', '#DC2626'),
        (29, 56, 17, 23, "Visit Store 1\n(Physical Travel)\nOnly 2/3 Stocked", '#FFFFFF', '#EF4444'),
        (52, 56, 17, 23, "Travel to Store 2\n(Traffic & Queue)\n0/3 Items (Closed)", '#FFFFFF', '#EF4444'),
        (75, 56, 19, 23, "Travel to Store 3\n(Search Exhaustion)\nPartial / Abandoned", '#FEE2E2', '#B91C1C')
    ]

    for x, y, w, h, text, bg, border in steps_top:
        box = patches.FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.5,rounding_size=1.5",
                                     facecolor=bg, edgecolor=border, linewidth=1.2)
        ax.add_patch(box)
        ax.text(x + w/2, y + h/2, text, ha='center', va='center', fontsize=8.5, color='#1E293B', fontweight='medium')

    # Arrows for top
    for start_x in [23.5, 46.5, 69.5]:
        ax.annotate('', xy=(start_x + 5, 67.5), xytext=(start_x, 67.5),
                    arrowprops=dict(arrowstyle="->", color='#DC2626', lw=1.8))

    # Metric label top
    ax.text(50, 53, "Result: 75–120 Mins Wasted • 34% Prescription Abandonment • Lost Working Wages", 
            ha='center', va='center', fontsize=8.5, color='#B91C1C', fontweight='bold')

    # ----------------- BOTTOM PANEL: PHARMALINK PARALLEL -----------------
    rect_bot = patches.FancyBboxPatch((3, 6), 94, 41, boxstyle="round,pad=1,rounding_size=2",
                                      facecolor='#F0FDF4', edgecolor='#34D399', linewidth=1.5)
    ax.add_patch(rect_bot)
    ax.text(6, 43, "B. PharmaLink Parallel Broadcast Protocol (O(1) Constant Discovery)", 
            fontsize=10.5, fontweight='bold', color='#065F46')

    # Patient step
    b1 = patches.FancyBboxPatch((6, 13), 16, 25, boxstyle="round,pad=0.5,rounding_size=1.5",
                                facecolor='#FFFFFF', edgecolor='#10B981', linewidth=1.2)
    ax.add_patch(b1)
    ax.text(14, 25.5, "Patient\n1-Tap Request\n(GPS Radius 1–5km)", ha='center', va='center', 
            fontsize=8.5, color='#0F172A', fontweight='bold')

    # Radial Hub
    ax.annotate('', xy=(29, 33), xytext=(22.5, 27), arrowprops=dict(arrowstyle="->", color='#059669', lw=1.5))
    ax.annotate('', xy=(29, 25.5), xytext=(22.5, 25.5), arrowprops=dict(arrowstyle="->", color='#059669', lw=1.5))
    ax.annotate('', xy=(29, 18), xytext=(22.5, 24), arrowprops=dict(arrowstyle="->", color='#059669', lw=1.5))

    # Pharmacy parallel nodes
    pharmacies = [
        (29, 30.5, 18, 7.5, "Chemist A: 100% Stock"),
        (29, 21.5, 18, 7.5, "Chemist B: 66% Stock"),
        (29, 12.5, 18, 7.5, "Chemist C: 33% Stock")
    ]
    for x, y, w, h, text in pharmacies:
        pbox = patches.FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.4,rounding_size=1",
                                      facecolor='#FFFFFF', edgecolor='#059669', linewidth=1)
        ax.add_patch(pbox)
        ax.text(x + w/2, y + h/2, text, ha='center', va='center', fontsize=7.5, color='#065F46')

    # Ranking Engine
    ax.annotate('', xy=(53, 25.5), xytext=(47.5, 25.5), arrowprops=dict(arrowstyle="->", color='#059669', lw=1.5))
    b2 = patches.FancyBboxPatch((53, 14), 18, 23, boxstyle="round,pad=0.5,rounding_size=1.5",
                                facecolor='#FFFFFF', edgecolor='#059669', linewidth=1.2)
    ax.add_patch(b2)
    ax.text(62, 25.5, "Matchmaking\nEngine (lib/matching)\nScores & Ranks\nBest Pharmacy", ha='center', va='center', 
            fontsize=8, color='#0F172A', fontweight='medium')

    # Atomic Lock & PIN
    ax.annotate('', xy=(77, 25.5), xytext=(71.5, 25.5), arrowprops=dict(arrowstyle="->", color='#059669', lw=1.5))
    b3 = patches.FancyBboxPatch((77, 14), 17, 23, boxstyle="round,pad=0.5,rounding_size=1.5",
                                facecolor='#DCFCE7', edgecolor='#15803D', linewidth=1.4)
    ax.add_patch(b3)
    ax.text(85.5, 25.5, "Atomic Lock\n5-Digit PIN\n1 Direct Trip\n(Fulfillment 100%)", ha='center', va='center', 
            fontsize=8.5, color='#14532D', fontweight='bold')

    # Metric label bottom
    ax.text(50, 8.5, "Result: Under 12 Mins Total Time • Guaranteed Stock Hold • Single Shortest Direct Trip", 
            ha='center', va='center', fontsize=8.5, color='#065F46', fontweight='bold')

    plt.tight_layout()
    output_path = "reference doc/figures/fig_2_1_workflow_comparison.png"
    plt.savefig(output_path, dpi=300, bbox_inches='tight')
    plt.close()
    print(f"Generated: {output_path}")

# ==============================================================================
# FIGURE 4.1: Four-Tier System Architecture Diagram
# ==============================================================================
def create_fig_4_1():
    fig, ax = plt.subplots(figsize=(10.5, 6.2), dpi=300)
    ax.set_xlim(0, 100)
    ax.set_ylim(0, 100)
    ax.axis('off')

    fig.patch.set_facecolor('#FFFFFF')
    ax.set_facecolor('#FFFFFF')

    # Header Title
    ax.text(50, 96, "PHARMALINK FOUR-TIER SYSTEM ARCHITECTURE", ha='center', va='center', 
            fontsize=13, fontweight='bold', color='#0F172A')

    layers = [
        (4, 73, 92, 19, "LAYER 1: PRESENTATION & CLIENT EXPERIENCE LAYER", 
         "#F8FAFC", "#64748B", 
         [("Patient Web App (Next.js 14 RSC)", "#FFFFFF", "#0284C7"),
          ("Interactive Leaflet / OSM Picker", "#FFFFFF", "#0284C7"),
          ("Pharmacy Terminal UI (Touch-First)", "#FFFFFF", "#0284C7"),
          ("Admin Verification Queue (/admin)", "#FFFFFF", "#0284C7")]),

        (4, 50, 92, 19, "LAYER 2: API GATEWAY & BUSINESS LOGIC LAYER", 
         "#F0FDF4", "#10B981", 
         [("Next.js Edge / Node Route Handlers", "#FFFFFF", "#059669"),
          ("Zod Runtime DTO Schema Validation", "#FFFFFF", "#059669"),
          ("NextAuth.js RBAC & JWT Middleware", "#FFFFFF", "#059669"),
          ("Bcrypt OTP Phone Authentication", "#FFFFFF", "#059669")]),

        (4, 27, 92, 19, "LAYER 3: DATA PERSISTENCE & GEOSPATIAL ENGINE", 
         "#EFF6FF", "#3B82F6", 
         [("MongoDB Atlas 7.0+ (Mongoose 8 ODM)", "#FFFFFF", "#2563EB"),
          ("Native 2dsphere GeoJSON Point Index", "#FFFFFF", "#2563EB"),
          ("Optimistic Locking ($inc version: 1)", "#FFFFFF", "#2563EB"),
          ("Zero-PII Secure Data Partitioning", "#FFFFFF", "#2563EB")]),

        (4, 4, 92, 19, "LAYER 4: BACKGROUND DAEMONS & MAINTENANCE WORKERS", 
         "#FFFBEB", "#F59E0B", 
         [("60s Cron Sweep Daemon (scripts/run-cron)", "#FFFFFF", "#D97706"),
          ("Auto-Escalation Radius Expansion (50% Time)", "#FFFFFF", "#D97706"),
          ("Greedy Set-Cover Heuristic (80% Time)", "#FFFFFF", "#D97706"),
          ("Bayesian EMA Reliability Scoring Engine", "#FFFFFF", "#D97706")])
    ]

    for x_l, y_l, w_l, h_l, title_l, bg_l, border_l, components in layers:
        # Outer Layer Container
        card = patches.FancyBboxPatch((x_l, y_l), w_l, h_l, boxstyle="round,pad=0.8,rounding_size=1.5",
                                      facecolor=bg_l, edgecolor=border_l, linewidth=1.3)
        ax.add_patch(card)
        ax.text(x_l + 3, y_l + h_l - 3.5, title_l, fontsize=9.5, fontweight='bold', color='#1E293B')

        # Sub components
        comp_w = 20.5
        comp_h = 10
        comp_gap = 1.8
        start_x = x_l + 2.5
        y_c = y_l + 2.5

        for i, (c_name, c_bg, c_bdr) in enumerate(components):
            x_c = start_x + i * (comp_w + comp_gap)
            c_box = patches.FancyBboxPatch((x_c, y_c), comp_w, comp_h, boxstyle="round,pad=0.4,rounding_size=1",
                                          facecolor=c_bg, edgecolor=c_bdr, linewidth=1.1)
            ax.add_patch(c_box)
            ax.text(x_c + comp_w/2, y_c + comp_h/2, c_name, ha='center', va='center', 
                    fontsize=7.8, color='#0F172A', fontweight='medium')

    # Bidirectional vertical arrows between layers
    for arr_y in [72.8, 49.8, 26.8]:
        ax.annotate('', xy=(50, arr_y - 1.2), xytext=(50, arr_y + 1.2),
                    arrowprops=dict(arrowstyle="<->", color='#64748B', lw=1.4))

    plt.tight_layout()
    output_path = "reference doc/figures/fig_4_1_system_architecture.png"
    plt.savefig(output_path, dpi=300, bbox_inches='tight')
    plt.close()
    print(f"Generated: {output_path}")

# ==============================================================================
# FIGURE 4.2: End-to-End Operational Lifecycle & Transaction Flowchart
# ==============================================================================
def create_fig_4_2():
    fig, ax = plt.subplots(figsize=(10.5, 6.0), dpi=300)
    ax.set_xlim(0, 100)
    ax.set_ylim(0, 100)
    ax.axis('off')

    fig.patch.set_facecolor('#FFFFFF')
    ax.set_facecolor('#FFFFFF')

    ax.text(50, 96, "TRANSACTIONAL LIFECYCLE & STATE MACHINE FLOWCHART", ha='center', va='center', 
            fontsize=13, fontweight='bold', color='#0F172A')

    # Flowchart boxes
    # Row 1: Request Creation -> Schedule H Check -> Geospatial Broadcast
    b1 = patches.FancyBboxPatch((4, 76), 26, 14, boxstyle="round,pad=0.5,rounding_size=1.5",
                                facecolor='#EFF6FF', edgecolor='#3B82F6', linewidth=1.2)
    ax.add_patch(b1)
    ax.text(17, 83, "1. Patient Request\n• Multi-Item Medicine List\n• Radius (1–5km) & Deadline", 
            ha='center', va='center', fontsize=8, color='#1E293B', fontweight='bold')

    ax.annotate('', xy=(37, 83), xytext=(30.5, 83), arrowprops=dict(arrowstyle="->", color='#2563EB', lw=1.5))

    b2 = patches.FancyBboxPatch((37, 76), 26, 14, boxstyle="round,pad=0.5,rounding_size=1.5",
                                facecolor='#FEF3C7', edgecolor='#F59E0B', linewidth=1.2)
    ax.add_patch(b2)
    ax.text(50, 83, "2. Regulatory Gate\n• Schedule H/H1/X Check?\n• Upload Doctor Prescription", 
            ha='center', va='center', fontsize=8, color='#92400E', fontweight='bold')

    ax.annotate('', xy=(70, 83), xytext=(63.5, 83), arrowprops=dict(arrowstyle="->", color='#2563EB', lw=1.5))

    b3 = patches.FancyBboxPatch((70, 76), 26, 14, boxstyle="round,pad=0.5,rounding_size=1.5",
                                facecolor='#EFF6FF', edgecolor='#3B82F6', linewidth=1.2)
    ax.add_patch(b3)
    ax.text(83, 83, "3. 2dsphere Broadcast\n• Query Verified Stores\n• Status: 'broadcasting'", 
            ha='center', va='center', fontsize=8, color='#1E293B', fontweight='bold')

    # Row 1 to Row 2 turn arrow
    ax.annotate('', xy=(83, 62), xytext=(83, 75.5), arrowprops=dict(arrowstyle="->", color='#2563EB', lw=1.5))

    # Row 2: Pharmacy Ticks -> Match Ranking -> Patient Confirm
    b4 = patches.FancyBboxPatch((70, 48), 26, 14, boxstyle="round,pad=0.5,rounding_size=1.5",
                                facecolor='#F0FDF4', edgecolor='#10B981', linewidth=1.2)
    ax.add_patch(b4)
    ax.text(83, 55, "4. Pharmacy Terminal\n• Itemized 1-Tap Ticking\n• Record respondedAt (s)", 
            ha='center', va='center', fontsize=8, color='#065F46', fontweight='bold')

    ax.annotate('', xy=(63.5, 55), xytext=(69.5, 55), arrowprops=dict(arrowstyle="->", color='#059669', lw=1.5))

    b5 = patches.FancyBboxPatch((37, 48), 26, 14, boxstyle="round,pad=0.5,rounding_size=1.5",
                                facecolor='#F0FDF4', edgecolor='#10B981', linewidth=1.2)
    ax.add_patch(b5)
    ax.text(50, 55, "5. Matchmaking Heuristic\n• 40% Fill + 20% Dist +\n  20% Trust + 20% Speed", 
            ha='center', va='center', fontsize=8, color='#065F46', fontweight='bold')

    ax.annotate('', xy=(30.5, 55), xytext=(36.5, 55), arrowprops=dict(arrowstyle="->", color='#059669', lw=1.5))

    b6 = patches.FancyBboxPatch((4, 48), 26, 14, boxstyle="round,pad=0.5,rounding_size=1.5",
                                facecolor='#EFF6FF', edgecolor='#3B82F6', linewidth=1.2)
    ax.add_patch(b6)
    ax.text(17, 55, "6. Patient Selection\n• Compare Ranked Cards\n• Click 'Confirm Pharmacy'", 
            ha='center', va='center', fontsize=8, color='#1E293B', fontweight='bold')

    # Row 2 to Row 3 turn arrow
    ax.annotate('', xy=(17, 34), xytext=(17, 47.5), arrowprops=dict(arrowstyle="->", color='#2563EB', lw=1.5))

    # Row 3: Atomic Lock -> Counter Verification -> Reliability Update
    b7 = patches.FancyBboxPatch((4, 19), 26, 15, boxstyle="round,pad=0.5,rounding_size=1.5",
                                facecolor='#DCFCE7', edgecolor='#15803D', linewidth=1.4)
    ax.add_patch(b7)
    ax.text(17, 26.5, "7. Atomic Lock Protocol\n• Status -> 'confirmed'\n• Auto-Release Competing\n• Generate 5-Digit PIN", 
            ha='center', va='center', fontsize=8, color='#14532D', fontweight='bold')

    ax.annotate('', xy=(37, 26.5), xytext=(30.5, 26.5), arrowprops=dict(arrowstyle="->", color='#15803D', lw=1.5))

    b8 = patches.FancyBboxPatch((37, 19), 26, 15, boxstyle="round,pad=0.5,rounding_size=1.5",
                                facecolor='#EFF6FF', edgecolor='#3B82F6', linewidth=1.2)
    ax.add_patch(b8)
    ax.text(50, 26.5, "8. Counter PIN Handshake\n• Patient Visits Store\n• Pharmacist Verifies PIN\n• Physical Dispensing Done", 
            ha='center', va='center', fontsize=8, color='#1E293B', fontweight='bold')

    ax.annotate('', xy=(70, 26.5), xytext=(63.5, 26.5), arrowprops=dict(arrowstyle="->", color='#2563EB', lw=1.5))

    b9 = patches.FancyBboxPatch((70, 19), 26, 15, boxstyle="round,pad=0.5,rounding_size=1.5",
                                facecolor='#F3E8FF', edgecolor='#9333EA', linewidth=1.2)
    ax.add_patch(b9)
    ax.text(83, 26.5, "9. Trust Engine Feedback\n• Status -> 'fulfilled'\n• Bayesian EMA Recalc\n  (+100 Fill / -95 Mismatch)", 
            ha='center', va='center', fontsize=8, color='#581C87', fontweight='bold')

    # Bottom escalation footnote
    fnote = patches.FancyBboxPatch((4, 4), 92, 9, boxstyle="round,pad=0.3,rounding_size=1",
                                   facecolor='#F8FAFC', edgecolor='#CBD5E1', linewidth=1)
    ax.add_patch(fnote)
    ax.text(50, 8.5, "Escalation Sub-Loop: At 50% deadline -> Auto-double radius • At 80% deadline -> Greedy 2-store set-cover split hint", 
            ha='center', va='center', fontsize=8, color='#475569', fontstyle='italic')

    plt.tight_layout()
    output_path = "reference doc/figures/fig_4_2_transaction_flowchart.png"
    plt.savefig(output_path, dpi=300, bbox_inches='tight')
    plt.close()
    print(f"Generated: {output_path}")

# ==============================================================================
# FIGURE 4.3: Multi-Tier Pharmacy Verification & Trust Governance Pipeline
# ==============================================================================
def create_fig_4_3():
    fig, ax = plt.subplots(figsize=(10.5, 5.2), dpi=300)
    ax.set_xlim(0, 100)
    ax.set_ylim(0, 100)
    ax.axis('off')

    fig.patch.set_facecolor('#FFFFFF')
    ax.set_facecolor('#FFFFFF')

    ax.text(50, 95, "MULTI-TIER PHARMACY VERIFICATION & GOVERNANCE PIPELINE", ha='center', va='center', 
            fontsize=13, fontweight='bold', color='#0F172A')

    # Step 1: Registration Submission
    b1 = patches.FancyBboxPatch((4, 25), 21, 58, boxstyle="round,pad=0.8,rounding_size=1.5",
                                facecolor='#F8FAFC', edgecolor='#64748B', linewidth=1.2)
    ax.add_patch(b1)
    ax.text(14.5, 78, "STAGE 1:\nONBOARDING DATA", ha='center', va='center', fontsize=9, fontweight='bold', color='#1E293B')
    
    tier_items = [
        "Tier 1: Drug License\n(Form 20 / Form 21)",
        "Tier 2: Pharmacist Reg\n(State Council Number)",
        "Tier 3: Premise GPS\n(Geo-tagged Signboard)"
    ]
    for idx, t_text in enumerate(tier_items):
        tb = patches.FancyBboxPatch((6, 57 - idx * 15), 17, 12, boxstyle="round,pad=0.3,rounding_size=1",
                                    facecolor='#FFFFFF', edgecolor='#94A3B8', linewidth=1)
        ax.add_patch(tb)
        ax.text(14.5, 63 - idx * 15, t_text, ha='center', va='center', fontsize=7.5, color='#334155')

    ax.annotate('', xy=(30, 54), xytext=(25.5, 54), arrowprops=dict(arrowstyle="->", color='#475569', lw=1.5))

    # Step 2: Automated Verification Gates
    b2 = patches.FancyBboxPatch((30, 25), 20, 58, boxstyle="round,pad=0.8,rounding_size=1.5",
                                facecolor='#EFF6FF', edgecolor='#3B82F6', linewidth=1.2)
    ax.add_patch(b2)
    ax.text(40, 78, "STAGE 2:\nAUTOMATED GATES", ha='center', va='center', fontsize=9, fontweight='bold', color='#1E3A8A')

    gate_items = [
        "License Format &\nChecksum Regex",
        "Council Registration\nExpiration Check",
        "Geospatial Coordinate\nCross-Match"
    ]
    for idx, g_text in enumerate(gate_items):
        gb = patches.FancyBboxPatch((31.5, 57 - idx * 15), 17, 12, boxstyle="round,pad=0.3,rounding_size=1",
                                    facecolor='#FFFFFF', edgecolor='#60A5FA', linewidth=1)
        ax.add_patch(gb)
        ax.text(40, 63 - idx * 15, g_text, ha='center', va='center', fontsize=7.5, color='#1E40AF')

    ax.annotate('', xy=(55, 54), xytext=(50.5, 54), arrowprops=dict(arrowstyle="->", color='#475569', lw=1.5))

    # Step 3: Admin Review Queue
    b3 = patches.FancyBboxPatch((55, 25), 20, 58, boxstyle="round,pad=0.8,rounding_size=1.5",
                                facecolor='#FFFBEB', edgecolor='#F59E0B', linewidth=1.2)
    ax.add_patch(b3)
    ax.text(65, 78, "STAGE 3:\nADMIN QUEUE", ha='center', va='center', fontsize=9, fontweight='bold', color='#92400E')

    admin_items = [
        "Human Review (/admin)\nDocument Inspection",
        "Authoritative State\nRecord Cross-Check",
        "Compliance Officer\nSign-Off Action"
    ]
    for idx, a_text in enumerate(admin_items):
        ab = patches.FancyBboxPatch((56.5, 57 - idx * 15), 17, 12, boxstyle="round,pad=0.3,rounding_size=1",
                                    facecolor='#FFFFFF', edgecolor='#FBBF24', linewidth=1)
        ax.add_patch(ab)
        ax.text(65, 63 - idx * 15, a_text, ha='center', va='center', fontsize=7.5, color='#B45309')

    ax.annotate('', xy=(80, 54), xytext=(75.5, 54), arrowprops=dict(arrowstyle="->", color='#475569', lw=1.5))

    # Step 4: Ledger & Audit Status
    b4 = patches.FancyBboxPatch((80, 25), 16, 58, boxstyle="round,pad=0.8,rounding_size=1.5",
                                facecolor='#F0FDF4', edgecolor='#10B981', linewidth=1.4)
    ax.add_patch(b4)
    ax.text(88, 78, "STAGE 4:\nIMMUTABLE AUDIT", ha='center', va='center', fontsize=9, fontweight='bold', color='#065F46')

    audit_outcomes = [
        ("APPROVED\n(isVerified: true)", '#DCFCE7', '#15803D', '#14532D'),
        ("REJECTED\n(Audit Reason Log)", '#FEE2E2', '#DC2626', '#991B1B'),
        ("SUSPENDED\n(On Mismatch Ding)", '#FEF3C7', '#D97706', '#92400E')
    ]
    for idx, (o_text, o_bg, o_bdr, o_color) in enumerate(audit_outcomes):
        ob = patches.FancyBboxPatch((81.5, 57 - idx * 15), 13, 12, boxstyle="round,pad=0.3,rounding_size=1",
                                    facecolor=o_bg, edgecolor=o_bdr, linewidth=1.1)
        ax.add_patch(ob)
        ax.text(88, 63 - idx * 15, o_text, ha='center', va='center', fontsize=7.2, color=o_color, fontweight='bold')

    # Bottom summary box
    sum_box = patches.FancyBboxPatch((4, 8), 92, 11, boxstyle="round,pad=0.4,rounding_size=1",
                                     facecolor='#F1F5F9', edgecolor='#CBD5E1', linewidth=1)
    ax.add_patch(sum_box)
    ax.text(50, 13.5, "Immutable Audit Trail: All decisions recorded in VerificationAudit model with admin timestamp and rationale.", 
            ha='center', va='center', fontsize=8.5, color='#334155', fontweight='medium')

    plt.tight_layout()
    output_path = "reference doc/figures/fig_4_3_verification_pipeline.png"
    plt.savefig(output_path, dpi=300, bbox_inches='tight')
    plt.close()
    print(f"Generated: {output_path}")

if __name__ == "__main__":
    create_fig_2_1()
    create_fig_4_1()
    create_fig_4_2()
    create_fig_4_3()
    print("All 4 design & workflow diagrams generated successfully!")
