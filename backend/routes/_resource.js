import { Router } from "express";
import { authenticate, requirePermission } from "../middleware/auth.js";

// Builds a REST router for a controller ({ list, get, create, update, remove }).
// Every route requires authentication. `perms` is either a single permission
// string applied to all operations, or an object with per-op permissions:
//   { read, create, update, remove }
export function resourceRouter(controller, perms) {
  const p =
    typeof perms === "string"
      ? { read: perms, create: perms, update: perms, remove: perms }
      : perms;

  const r = Router({ mergeParams: true });
  r.use(authenticate);

  if (controller.list) r.get("/", requirePermission(p.read), controller.list);
  if (controller.get) r.get("/:id", requirePermission(p.read), controller.get);
  if (controller.create) r.post("/", requirePermission(p.create), controller.create);
  if (controller.update) r.put("/:id", requirePermission(p.update), controller.update);
  if (controller.remove) r.delete("/:id", requirePermission(p.remove), controller.remove);

  return r;
}
