import { Transform } from 'class-transformer';

/** Turns the query-string values "true" / "false" into booleans. */
export const ToBoolean = () =>
  Transform(({ value }: { value: unknown }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  });
