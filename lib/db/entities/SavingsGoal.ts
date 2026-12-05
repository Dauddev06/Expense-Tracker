import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from "typeorm";
import type { User } from "./Users";
import { moneyTransformer } from "../transformers";

// Something you are saving up for ("Umrah fund: PKR 500,000").
// Progress is the balance of the account the goal is linked to (Savings or
// an extra savings account), so nothing has to be added to the goal by hand.
@Entity({ name: "savings_goals" })
@Index(["userId"])
export class SavingsGoal {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "varchar", length: 60 })
  name!: string;

  @Column({ type: "numeric", precision: 12, scale: 2, transformer: moneyTransformer })
  target!: number;

  // "savings" or an extra savings account key ("sv_...")
  @Column({ type: "varchar", length: 20, default: "savings" })
  account!: string;

  // Optional "by when", e.g. 2027-08-01
  @Column({ type: "date", nullable: true })
  targetDate!: string | null;

  @Column({ type: "uuid" })
  userId!: string;

  @ManyToOne("User", { onDelete: "CASCADE" })
  @JoinColumn({ name: "userId" })
  user!: Relation<User>;

  @CreateDateColumn({ type: "timestamptz" })
  createdAt!: Date;
}
