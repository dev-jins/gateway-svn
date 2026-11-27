import { z } from "zod";

/** `POST /v1/launch`: open a game for a Provider A session the operator created. */
export const launchRequestSchema = z.object({
    gameId: z.string(),
    sessionKey: z.string().min(1),
    demo: z.boolean().default(false),
});
