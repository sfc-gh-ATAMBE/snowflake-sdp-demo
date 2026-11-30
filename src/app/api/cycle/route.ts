import { NextRequest, NextResponse } from "next/server";

let currentPhaseIndex = 0;
const PHASES = ["investment_targets", "organic_rd", "ma_integration", "talent_planning", "cloud_infra", "portfolio_consolidation"];

export async function GET() {
  return NextResponse.json({ currentPhase: PHASES[currentPhaseIndex], phaseIndex: currentPhaseIndex, totalPhases: PHASES.length });
}

export async function POST(req: NextRequest) {
  const { action } = await req.json();
  if (action === "advance") {
    if (currentPhaseIndex < PHASES.length - 1) currentPhaseIndex++;
    return NextResponse.json({ currentPhase: PHASES[currentPhaseIndex], phaseIndex: currentPhaseIndex });
  }
  if (action === "reset") {
    currentPhaseIndex = 0;
    return NextResponse.json({ currentPhase: PHASES[currentPhaseIndex], phaseIndex: currentPhaseIndex });
  }
  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
