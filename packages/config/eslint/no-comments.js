const ALLOWED = [/^\s*@ts-expect-error\b/, /^\s*eslint-disable/];

export const noComments = {
  meta: {
    type: "suggestion",
    schema: [],
    messages: { forbidden: "Comments are not allowed in this codebase." },
  },
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          if (comment.type === "Shebang") continue;
          if (ALLOWED.some((pattern) => pattern.test(comment.value))) continue;
          context.report({ loc: comment.loc, messageId: "forbidden" });
        }
      },
    };
  },
};
