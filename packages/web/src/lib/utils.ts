export const getDateFromParams = (url: URL) => {
  const date = url.searchParams.get("date");
  let currentDate = new Date();

  if (date) {
    currentDate = new Date(date);
  }
  const startDate = new Date(
    currentDate.getFullYear(),
    currentDate.getMonth(),
    1,
    0,
    0,
    0,
    0,
  );
  const endDate = new Date(
    currentDate.getFullYear(),
    currentDate.getMonth() + 1,
    0,
    23,
    59,
    59,
    59,
  );

  return { startDate, endDate, currentDate };
};
