import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEnt } from './BaseEnt';
import { Company } from './Company';
import { Contact } from './Contact';
import { User } from './User';
import { ContactLogType } from './enums/ContactLogType';

@Entity()
export class CompanyContactLog extends BaseEnt {
  /** Day on which the contact took place (YYYY-MM-DD) */
  @Column({ type: 'date' })
  contactDate!: string;

  /** How the contact took place */
  @Column({
    type: 'simple-enum',
    enum: ContactLogType,
  })
  type!: ContactLogType;

  /** What has been discussed */
  @Column({ type: 'text' })
  notes!: string;

  @Column({ type: 'integer', update: false })
  readonly companyId!: number;

  /** Company that has been contacted */
  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'companyId' })
  company!: Company;

  @Column({ type: 'integer', nullable: true })
  contactId!: number | null;

  /** Contact person that has been spoken to, if known */
  @ManyToOne(() => Contact, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'contactId' })
  contact!: Contact | null;

  @Column({ type: 'integer', update: false })
  readonly createdById!: number;

  /** User who wrote this entry */
  @ManyToOne(() => User)
  @JoinColumn({ name: 'createdById' })
  createdBy!: User;
}
