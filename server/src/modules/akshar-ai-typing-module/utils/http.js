export function ok(res, data = null, status = 200, message = "Success") {
  return res.status(status).json({
    success: true,
    message,
    ...(data !== null && { data }),
  });
}

export function fail(res, status, message, details = undefined) {
  return res.status(status).json({
    success: false,
    message,
    ...(details !== undefined && { details }),
  });
}
