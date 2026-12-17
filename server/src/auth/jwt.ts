import jwt, { SignOptions } from "jsonwebtoken";
import { env } from "../env";

type Purpose = "access" | "onboarding";

export const sign = (purpose: Purpose, data: object, expiresIn: SignOptions["expiresIn"]) =>
  jwt.sign({ ...data, purpose }, env.JWT_SECRET, { expiresIn });

export function verify(purpose: Purpose, token: string) {
  const p = jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] }) as jwt.JwtPayload;
  if (p.purpose !== purpose) throw new jwt.JsonWebTokenError("wrong token type");
  return p;
}
