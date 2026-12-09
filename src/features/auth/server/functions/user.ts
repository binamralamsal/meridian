import { redirect } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";

import { loginUserSchema } from "../../auth.schema";
import { getIPAddress } from "../use-cases/location";
import { verifyPassword } from "../use-cases/password";
import {
  createSession,
  deleteSessionTokenCookie,
  generateSessionToken,
  invalidateSession,
  setSessionTokenCookie,
} from "../use-cases/sessions";
import { getCurrentSessionFn } from "./sessions";

import { db } from "@/config/db";

export const loginUserFn = createServerFn({ method: "POST" })
  .validator(loginUserSchema)
  .handler(async (ctx) => {
    const { email, password } = ctx.data;

    const user = await db
      .selectFrom("users")
      .innerJoin("emails", "emails.userId", "users.id")
      .select([
        "users.id as id",
        "users.name",
        "users.password",
        "users.role",
        "emails.email",
      ])
      .where("email", "=", email)
      .executeTakeFirst();

    const errorMessage = "Oops! Incorrect email or password. Please try again";

    if (!user) return { status: "ERROR", message: errorMessage };

    const isPasswordValid = await verifyPassword({
      hashedPassword: user.password,
      password,
    });

    if (!isPasswordValid) return { status: "ERROR", message: errorMessage };

    const ip = getIPAddress() || "0.0.0.0";
    const userAgent = getRequestHeader("user-agent");

    if (!userAgent)
      return { status: "ERROR", message: "Invalid Login Attempt" };

    const token = generateSessionToken();
    await createSession({ token, userId: user.id, ip, userAgent });

    setSessionTokenCookie(token);

    return { status: "SUCCESS", message: "Login successful" };
  });

export const getCurrentUserFn = createServerFn({ method: "GET" }).handler(
  async () => {
    const currentSesion = await getCurrentSessionFn();
    if (!currentSesion) return null;

    const currentUser = await db
      .selectFrom("users")
      .innerJoin("emails", "emails.userId", "users.id")
      .select([
        "users.id",
        "users.name",
        "users.createdAt",
        "users.updatedAt",
        "users.role",
        "emails.email",
      ])
      .where("users.id", "=", currentSesion.userId)
      .executeTakeFirst();

    if (!currentUser) return null;

    return { session: currentSesion, user: currentUser };
  },
);

export const logoutUserFn = createServerFn({ method: "POST" }).handler(
  async () => {
    const currentSesion = await getCurrentSessionFn();
    if (currentSesion) {
      await invalidateSession(currentSesion.id);
      deleteSessionTokenCookie();
    }

    throw redirect({ to: "/login", search: { redirect_url: "/admin" } });
  },
);
