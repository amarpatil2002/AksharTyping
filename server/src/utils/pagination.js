const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;

function positiveInteger(value, fallback) {
  // Accept query-string numbers, but reject partial strings such as "3abc".
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export function getPagination(query = {}, options = {}) {
  const defaultPage = positiveInteger(options.defaultPage, DEFAULT_PAGE);
  const defaultLimit = positiveInteger(options.defaultLimit, DEFAULT_LIMIT);
  const maxLimit = Math.max(
    defaultLimit,
    positiveInteger(options.maxLimit, MAX_LIMIT),
  );

  const page = positiveInteger(query?.page, defaultPage);
  const limit = Math.min(
    positiveInteger(query?.limit, defaultLimit),
    maxLimit,
  );
  const skip = (page - 1) * limit;

  // MongoDB skip values must stay within JavaScript's exact integer range.
  if (!Number.isSafeInteger(skip)) {
    throw new RangeError("Pagination page is too large.");
  }

  return { page, limit, skip };
}

export function getPaginationMeta(page, limit, total) {
  const currentPage = positiveInteger(page, DEFAULT_PAGE);
  const pageLimit = positiveInteger(limit, DEFAULT_LIMIT);
  const count = Number.isSafeInteger(total) && total >= 0 ? total : 0;
  const totalPages = Math.ceil(count / pageLimit);
  const hasPreviousPage = currentPage > 1 && count > 0;
  const hasNextPage = currentPage < totalPages;

  return {
    total: count,
    page: currentPage,
    limit: pageLimit,
    totalPages,
    hasNextPage,
    hasPreviousPage,
    // Preserve the spelling used by existing endpoints.
    hasPrevPage: hasPreviousPage,
    nextPage: hasNextPage ? currentPage + 1 : null,
    previousPage: hasPreviousPage ? currentPage - 1 : null,
  };
}

export async function paginate(
  model,
  {
    filter = {},
    page = DEFAULT_PAGE,
    limit = DEFAULT_LIMIT,
    maxLimit = MAX_LIMIT,
    defaultLimit = DEFAULT_LIMIT,
    sort = { createdAt: -1, _id: -1 },
    select,
    populate,
  } = {},
) {
  if (!model || typeof model.find !== "function" || typeof model.countDocuments !== "function") {
    throw new TypeError("paginate requires a Mongoose model with find and countDocuments.");
  }
  if (!filter || typeof filter !== "object" || Array.isArray(filter)) {
    throw new TypeError("Pagination filter must be an object.");
  }

  const { page: currentPage, limit: pageLimit, skip } = getPagination(
    { page, limit },
    { defaultPage: DEFAULT_PAGE, defaultLimit, maxLimit },
  );

  const query = model.find(filter).sort(sort).skip(skip).limit(pageLimit);
  if (select != null) query.select(select);
  if (populate != null) query.populate(populate);

  const [data, total] = await Promise.all([
    query.lean().exec(),
    model.countDocuments(filter).exec(),
  ]);

  return {
    data,
    pagination: getPaginationMeta(currentPage, pageLimit, total),
  };
}

export async function paginateAggregate(
  model,
  pipeline,
  {
    page = DEFAULT_PAGE,
    limit = DEFAULT_LIMIT,
    maxLimit = MAX_LIMIT,
    defaultLimit = DEFAULT_LIMIT,
    dataPipeline = [],
    dataField = "data",
  } = {},
) {
  if (!model || typeof model.aggregate !== "function") {
    throw new TypeError("paginateAggregate requires a Mongoose model with aggregate.");
  }
  if (!Array.isArray(pipeline) || !Array.isArray(dataPipeline)) {
    throw new TypeError("Aggregation pipelines must be arrays.");
  }

  const { page: currentPage, limit: pageLimit, skip } = getPagination(
    { page, limit },
    { defaultPage: DEFAULT_PAGE, defaultLimit, maxLimit },
  );

  const [result] = await model.aggregate([
    ...pipeline,
    {
      $facet: {
        [dataField]: [
          { $skip: skip },
          { $limit: pageLimit },
          ...dataPipeline,
        ],
        totalCount: [{ $count: "total" }],
      },
    },
  ]).allowDiskUse(true);

  const total = result?.totalCount?.[0]?.total || 0;

  return {
    data: result?.[dataField] || [],
    pagination: getPaginationMeta(currentPage, pageLimit, total),
  };
}
