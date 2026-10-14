export const contactLine = (email: string | undefined = import.meta.env.VITE_CONTACT_EMAIL): string =>
  email ? `Write to [${email}](mailto:${email}).` : "Contact the person who gave you access to this site.";
