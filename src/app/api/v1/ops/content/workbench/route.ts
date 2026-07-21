import { NextResponse } from "next/server";

import {
  contentOperatorPrivateResponse,
  contentOperatorRouteError,
  getContentOperatorSessionToken,
} from "@/server/content-operator-http";
import { loadContentOperatorWorkbench } from "@/server/content-operator-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return contentOperatorPrivateResponse(
      NextResponse.json(await loadContentOperatorWorkbench(await getContentOperatorSessionToken())),
    );
  } catch (error) {
    return contentOperatorRouteError(error, "The content workbench could not be loaded.");
  }
}
