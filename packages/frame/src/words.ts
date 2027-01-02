/** What the app is called within a sentence ("the console"), at the start of one. */
export const begun = (called: string) => called[0].toUpperCase() + called.slice(1);
