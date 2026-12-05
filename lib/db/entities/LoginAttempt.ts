import { Column, Entity, PrimaryColumn } from "typeorm";

// Failed logins per email, to slow down password guessing.
// One row per email; it is reset after a successful login or once its
// time window has passed (see user.service.ts).
@Entity({ name: "login_attempts" })
export class LoginAttempt {
  // The email, lower-cased
  @PrimaryColumn({ type: "varchar", length: 320 })
  key!: string;

  @Column({ type: "int", default: 0 })
  failures!: number;

  // When the first failure of the current window happened
  @Column({ type: "timestamptz" })
  windowStart!: Date;
}
