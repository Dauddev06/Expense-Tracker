import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn, UpdateDateColumn, type Relation } from "typeorm";
import type { User } from "./Users";
import { moneyTransformer } from "../transformers";

// A monthly spending limit for one category ("Food: PKR 25,000 a month").
// One row per user and category; no row = no budget for that category.
@Entity({ name: "budgets" })
export class Budget {
  @PrimaryColumn({ type: "uuid" })
  userId!: string;

  @PrimaryColumn({ type: "varchar", length: 30 })
  category!: string;

  @Column({ type: "numeric", precision: 12, scale: 2, transformer: moneyTransformer })
  amount!: number;

  @ManyToOne("User", { onDelete: "CASCADE" })
  @JoinColumn({ name: "userId" })
  user!: Relation<User>;

  @UpdateDateColumn({ type: "timestamptz" })
  updatedAt!: Date;
}
