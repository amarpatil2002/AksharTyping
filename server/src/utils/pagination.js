export const getPagination = (query) => {
  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 10;

  return {
    page,
    limit,
    skip: (page - 1) * limit,
  };
};

export const getPaginationMeta = (page, limit, total) => ({
  page,
  limit,
  total,
  totalPages: Math.ceil(total / limit),
  hasNextPage: page * limit < total,
  hasPreviousPage: page > 1,
});

export async function paginate(
  model,
  {
    filter = {},
    page = 1,
    limit = 10,
    sort = { createdAt: -1, _id: -1 },
    select,
    populate,
  } = {},
) {
  const currentPage = Math.max(1, Math.floor(Number(page) || 1));
  const pageLimit = Math.min(100, Math.max(1, Math.floor(Number(limit) || 10)));

  const skip = (currentPage - 1) * pageLimit;

  const [data, total] = await Promise.all([
    model
      .find(filter)
      .sort(sort)
      .skip(skip)
      .limit(pageLimit)
      .select(select)
      .populate(populate)
      .lean(),

    model.countDocuments(filter),
  ]);

  const totalPages = Math.ceil(total / pageLimit);

  return {
    data,
    pagination: {
      total,
      page: currentPage,
      limit: pageLimit,
      totalPages,
      hasNextPage: currentPage < totalPages,
      hasPreviousPage: currentPage > 1 && total > 0,
      nextPage: currentPage < totalPages ? currentPage + 1 : null,
      previousPage: currentPage > 1 && total > 0 ? currentPage - 1 : null,
    },
  };
}
