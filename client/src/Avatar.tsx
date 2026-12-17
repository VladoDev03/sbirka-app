import { Person } from "./api";

export const Avatar = ({ person, size = "size-10" }: { person: Person; size?: string }) =>
  person.avatarUrl
    ? <img src={person.avatarUrl} alt="" className={`${size} rounded-full object-cover`} />
    : <span aria-hidden className={`${size} rounded-full bg-marigold grid place-items-center font-semibold`}>{person.firstName[0]}</span>;
