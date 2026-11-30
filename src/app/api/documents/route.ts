import { NextResponse } from "next/server";

const DOCUMENTS = [
  { doc_id: "d1", title: "{{SIGNAL_1_TITLE}}", source: "brief", source_ref: "{{SIGNAL_1_SOURCE}}", excerpt: "{{SIGNAL_1_EXCERPT}}", dimensions: ["{{BU_1_NAME}}", "{{ENTITY_3}}"], created_at: "2 days ago" },
  { doc_id: "d2", title: "{{SIGNAL_2_TITLE}}", source: "news", source_ref: "{{SIGNAL_2_SOURCE}}", excerpt: "{{SIGNAL_2_EXCERPT}}", dimensions: [""], created_at: "3 days ago" },
  { doc_id: "d3", title: "{{SIGNAL_3_TITLE}}", source: "news", source_ref: "{{SIGNAL_3_SOURCE}}", excerpt: "{{SIGNAL_3_EXCERPT}}", dimensions: [""], created_at: "5 days ago" },
  { doc_id: "d4", title: "{{SIGNAL_4_TITLE}}", source: "erp_feed", source_ref: "{{SIGNAL_4_SOURCE}}", excerpt: "{{SIGNAL_4_EXCERPT}}", dimensions: ["", "{{ENTITY_2}}", "COGS"], created_at: "1 week ago" },
  { doc_id: "d5", title: "{{SIGNAL_5_TITLE}}", source: "email", source_ref: "{{SIGNAL_5_SOURCE}}", excerpt: "{{SIGNAL_5_EXCERPT}}", dimensions: [""], created_at: "1 week ago" },
];

export async function GET() {
  return NextResponse.json({ documents: DOCUMENTS, total: DOCUMENTS.length });
}
