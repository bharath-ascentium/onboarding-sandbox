import mixpanel from "mixpanel-browser";

const isTrackingDisabled = process.env.NEXT_PUBLIC_APP_MODE === "local";

if (!isTrackingDisabled) {
  mixpanel.init(process.env.NEXT_PUBLIC_MIXPANEL_TOKEN as string);
}

interface UserData {
  $dealId: string;
  $email: string;
}

interface MixpanelResponse {
  status: number;
  error: string | null;
}

export const mixpanelUserCreation = async (props: any): Promise<void> => {
  const { dealId, email, eventTrackingType = "" } = props;

  const userData: UserData = {
    $dealId: dealId,
    $email: email,
  };

  Analytics.identify(dealId);
  Analytics.people.set(userData);
  Analytics.track(
    `ClientOnboardingPortal-SG-${eventTrackingType}-Email_Verification_Success`,
    { ...props }
  );
};

export const Analytics = {
  identify: (id: string, type: string = ""): void => {
    if (isTrackingDisabled) return;
    mixpanel.identify(id);
  },

  alias: (id: string, type: string = ""): void => {
    if (isTrackingDisabled) return;
    mixpanel.alias(id);
  },

  track: (
    name: string,
    props?: Record<string, any>,
    type: string = ""
  ): Promise<MixpanelResponse> => {
    if (isTrackingDisabled) return Promise.resolve({ status: 1, error: null });
    return new Promise((resolve, reject) => {
      if (name) {
        mixpanel.track(name, props, (response: any) => {
          // Fix: Check response directly, not response.status
          if (response !== 1) {
            reject(response.error || "Mixpanel tracking failed");
          } else {
            resolve({ status: 1, error: null });
          }
        });
      } else {
        reject(new Error("Event name is required"));
      }
    });
  },

  people: {
    set: (props: Record<string, any>, type: string = ""): void => {
      if (isTrackingDisabled) return;
      mixpanel.people.set(props);
    },
  },
};
