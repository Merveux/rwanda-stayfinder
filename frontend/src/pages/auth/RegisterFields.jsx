import { Field } from "../../components/ui";
import { COUNTRIES } from "../../utils/countries";

/** Shared registration fields for customers and property owners. */
export default function RegisterFields({ register, errors, watch }) {
  const cls = (name) => `input ${errors[name] ? "input-error" : ""}`;
  return (
    <>
      <Field label="Full name" htmlFor="full_name" error={errors.full_name?.message} required>
        <input id="full_name" autoComplete="name" className={cls("full_name")} {...register("full_name", { required: "Enter your full name.", minLength: { value: 2, message: "Name is too short." } })} />
      </Field>
      <Field label="Email" htmlFor="email" error={errors.email?.message} required>
        <input id="email" type="email" autoComplete="email" className={cls("email")} {...register("email", { required: "Enter your email.", pattern: { value: /^\S+@\S+\.\S+$/, message: "Enter a valid email." } })} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Country of residence" htmlFor="country" error={errors.country?.message} required>
          <input id="country" list="country-list" autoComplete="country-name" className={cls("country")} {...register("country", { required: "Enter your country." })} />
          <datalist id="country-list">{COUNTRIES.map((c) => <option key={c} value={c} />)}</datalist>
        </Field>
        <Field label="Phone with country code" htmlFor="phone" error={errors.phone?.message} hint="e.g. +14155550123" required>
          <input id="phone" type="tel" autoComplete="tel" placeholder="+" className={cls("phone")} {...register("phone", { required: "Enter your phone number.", pattern: { value: /^\+[1-9]\d{6,14}$/, message: "Use international format, e.g. +250788123456." } })} />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Password" htmlFor="password" error={errors.password?.message} hint="At least 8 characters, not too common." required>
          <input id="password" type="password" autoComplete="new-password" className={cls("password")} {...register("password", { required: "Choose a password.", minLength: { value: 8, message: "Use at least 8 characters." } })} />
        </Field>
        <Field label="Confirm password" htmlFor="confirm_password" error={errors.confirm_password?.message} required>
          <input id="confirm_password" type="password" autoComplete="new-password" className={cls("confirm_password")}
            {...register("confirm_password", { required: "Confirm your password.", validate: (v) => v === watch("password") || "Passwords do not match." })} />
        </Field>
      </div>
    </>
  );
}
