import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEnt } from './BaseEnt';
import { Company } from './Company';
import { CompanyContactLog } from './CompanyContactLog';
import { Contact } from './Contact';
import { User } from './User';

@Entity()
export class FollowUp extends BaseEnt {
  /** Day on which the company should be contacted (YYYY-MM-DD) */
  @Column({ type: 'date' })
  date!: string;

  @Column({ type: 'text' })
  description!: string;

  @Column({ type: 'integer', update: false })
  readonly companyId!: number;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'companyId' })
  company!: Company;

  @Column({ type: 'integer', nullable: true })
  contactId!: number | null;

  @ManyToOne(() => Contact, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'contactId' })
  contact!: Contact | null;

  @Column({ type: 'integer', nullable: true, update: false })
  readonly contactLogEntryId!: number | null;

  /** Contact log entry this follow-up came from, if any */
  @ManyToOne(() => CompanyContactLog, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'contactLogEntryId' })
  contactLogEntry!: CompanyContactLog | null;

  @Column({ type: 'integer', nullable: true })
  assignedToId!: number | null;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'assignedToId' })
  assignedTo!: User | null;

  /** When this follow-up was completed. Empty while it is open */
  @Column({ type: Date, precision: 6, nullable: true })
  completedAt!: Date | null;

  @Column({ type: 'integer', nullable: true })
  completedById!: number | null;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'completedById' })
  completedBy!: User | null;

  @Column({ type: 'integer', update: false })
  readonly createdById!: number;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'createdById' })
  createdBy!: User;
}
