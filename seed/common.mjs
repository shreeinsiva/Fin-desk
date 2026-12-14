import { fakerEN_IN as faker } from "@faker-js/faker";

faker.seed(2026);

export { faker };

export const pad = (n) => String(n).padStart(6, "0");
export const isoDay = (d) => d.toISOString().slice(0, 10);
export const personName = () => `${faker.person.firstName()} ${faker.person.lastName()}`;
export const birthDate = () => isoDay(faker.date.birthdate({ min: 21, max: 65, mode: "age", refDate: "2026-12-10" }));
export const recentDate = (from) => isoDay(faker.date.between({ from, to: "2026-12-10" }));
export const emailFor = (name, i) => `${name.toLowerCase().replace(/[^a-z]+/g, ".").replace(/^\.|\.$/g, "")}.${i}@example.com`;