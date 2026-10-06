import type { AccessService, AccessState, KeyVault, Member } from "@crafter/access";
import { HttpError } from "../http/errors";

export type AccessView = AccessState & { ownKey: boolean };

export type AccessGateDeps = { access: AccessService; vault: KeyVault };

const ENDED = {
  expired: "your access to Crafter has ended",
  used_up: "you have used all your build steps, add your own API key in settings to keep building",
};

export function createAccessGate({ access, vault }: AccessGateDeps) {
  async function view(user: Member): Promise<AccessView> {
    const [state, key] = await Promise.all([access.stateFor(user), vault.info(user.id)]);
    const ownKey = key !== null;
    return { ...state, ownKey, ended: ownKey && state.ended === "used_up" ? null : state.ended };
  }

  return {
    view,
    async require(user: Member): Promise<void> {
      const { ended } = await view(user);
      if (ended) throw new HttpError(403, "access_ended", ENDED[ended]);
    },
  };
}
