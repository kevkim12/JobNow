import { StarFilled } from "@ant-design/icons";

export default function Stars({
  rating,
  count,
}: {
  rating: number;
  count?: number;
}) {
  return (
    <span
      role="img"
      className="whitespace-nowrap"
      aria-label={`Rated ${rating} out of 5`}
    >
      <StarFilled className="text-amber-500" /> {rating.toFixed(1)}
      {count !== undefined && ` (${count})`}
    </span>
  );
}
