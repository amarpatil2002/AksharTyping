export function validateRequest(schema, target = "body") {
  const allowedTargets = ["body", "params", "query"];

  if (!allowedTargets.includes(target)) {
    throw new Error(`Invalid validation target: ${target}`);
  }

  return (req, res, next) => {
    const result = schema.safeParse(req[target]);

    if (!result.success) {
      s;
      return res.status(400).json({
        success: false,
        message: "Validation failed.",
        errors: result.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
    }

    req[`validated${target[0].toUpperCase()}${target.slice(1)}`] = result.data;

    next();
  };
}
