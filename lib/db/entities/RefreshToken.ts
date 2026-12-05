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

// One refresh token. Only its SHA-256 hash is stored: a copy of this table
// can't be used to log in. Every login starts a "family"; each refresh
// replaces the token with a new one in the same family (rotation). If an
// old, already-replaced token is used again, someone may have stolen it, so
// the whole family is revoked (see refresh-token.service.ts).
@Entity({ name: "refresh_tokens" })
export class RefreshToken {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Index()
  @Column({ type: "uuid" })
  userId!: string;

  @ManyToOne("User", { onDelete: "CASCADE" })
  @JoinColumn({ name: "userId" })
  user!: Relation<User>;

  // hex SHA-256 of the raw token
  @Column({ type: "varchar", length: 64, unique: true })
  tokenHash!: string;

  @Index()
  @Column({ type: "uuid" })
  familyId!: string;

  @Column({ type: "timestamptz" })
  expiresAt!: Date;

  @CreateDateColumn({ type: "timestamptz" })
  createdAt!: Date;

  // Set when it was replaced (rotation), at logout, or when its family was revoked
  @Column({ type: "timestamptz", nullable: true })
  revokedAt!: Date | null;

  // The token that replaced it (rotation only)
  @Column({ type: "uuid", nullable: true })
  replacedById!: string | null;
}
