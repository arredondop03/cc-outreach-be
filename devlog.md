## 2026-12-08 - 2.1 Skip the local Postgres service
- Did: Skipped task 2.1.
- Why: The database is already running locally.
- Rejected: Adding a `postgres` service to `docker-compose.yml`.
- Broke: none
- Proof: none (connection not tested)
- My take: "I am going to skip it because I am already running the database locally."

## 2026-12-08 - Conceptual database model (v1 and v2)
- Did:
  - Asked Claude to create a conceptual model from the project scope, importable into draw.io (`database-model.drawio`).
  - Reviewed it, asked questions about the entities and relationships, and made decisions before any file changed.
  - Had v2 created as a separate file (`database-model-v2.drawio`): additions in green, removals in red at the end of each entity.
  - Updated `project-scope.md` and `tech-stack.md` (`all_contacts` gets `saved_at`) and removed "call notes" from task 7.4.
- Decisions and why:
  - Removed experience summary ("my experience"), and with it the Settings entity, for the same reason as job post text: I haven't worked on a feature like this before and will research it when I implement it.
  - Company: added domain, summary and logo URL on the company itself, because I can also add them manually.
  - Company: added job post URL (on the company, not the contact) and target role. No job post text: I have not built a feature like this and need to research it first. It does not necessarily describe the company, and I am already pushing it with job post URL and target role. If I add it, I might make a separate Job Post entity linked to the company. I will do more research when I implement the feature.
  - Removed "enrichment data": it is not going to be a model in the database.
  - Removed Enrichment Run from the diagram. I questioned it in case it was not a table; plan task 5.2 does still store runs, but I am not sure I will keep it that way and will research it.
  - Contact: added do not contact, location and profile image URL. Removed source: it is not useful to the app. Once a contact is saved, it does not matter where I got it.
  - Sequence step stays on Follow-up: it describes the step of the follow-up, and I can get a contact's step from its follow-ups.
  - Interaction: channel is email or LinkedIn only (no calls: I will not be cold calling for now, only email and LinkedIn). The step comes from the optional link to the follow-up. No company stored on it: I get it through the contact. I will most likely not be in touch long enough for a contact to change employers, and if one does, I will move on to someone else at the original target company.
  - Added All Contacts with its fields: it is where I look for a contact first, before Apify.
  - Relationship label is now "may originate from": a contact might come from All Contacts but is not copied into it.
  - Removed "max 1 in_sequence" from the line, and did not want it as a separate note either. The rule itself still applies (task 2.8).
- Rejected:
  - Member LinkedIn ID on Contact: I will not use it for any functionality.
  - `contact_id` on All Contacts, or no mark at all. I chose `saved_at`: I will most likely not need to know which contact a row became, and deleting the contact should not make the person show up again. It is okay that the table is no longer read-only.
- Broke: Diagram script failed on `ImportError ... pyexpat ... Symbol not found: _XML_SetAllocTrackerActivationThreshold` (local Python). Fix: dropped the Python XML check and validated with `xmllint`.
- Proof: `xmllint --noout` passes on `database-model-v2.drawio`.
- Open: task 2.11 still needs to add the `saved_at` column and write access.

## 2026-12-08 - Logical database model (v1 and v2)
- Did:
  - Asked Claude to create a logical model. On the first version, I had the data types removed and the keys made bold so they are easy to identify.
  - The first version had way too much information that did not fit a logical model, so I looked up the definition and what goes into one, and fed that to the agent so it would try again.
  - Asked for it again, this time giving Claude a definition of a logical data model and a 10-step process (platform-independent, keys, high-level data types, 3NF). This version has data types again.
  - Had the lines rearranged because "has history of" (Contact to Interaction) overlapped All Contacts.
  - Questioned `never_contacted`, the separate Sequence Step entity and the unique on Interaction's follow-up ID.
  - Had v2 created (`database-logical-model-v2.drawio`): additions in green, removals in red.
  - Updated the implementation plan for outbound-only logging, no `never_contacted` and channel switching.
- Decisions and why:
  - Removed `never_contacted` and made contact status optional: an empty status tells me I never contacted them.
  - Removed the Sequence Step entity; step number and channel stay on Follow-up. The channel depends on the step as a general rule, but it can change: if a LinkedIn connection request is accepted, I would only use LinkedIn for the remaining steps.
  - Kept unique on Interaction's follow-up ID. I first thought it was redundant, since a follow-up ID is unique by nature, but the relationship between a follow-up and an interaction also has to be unique: there should only be one interaction per follow-up.
  - Removed direction from Interaction: I only want to log outbound messages. Once I get a response, the contact is removed from the sequence, so it won't matter.
  - Conceptual v3 still has direction on purpose: I missed it there, and this is where I made the decision.
- Rejected: Logging inbound interactions. Sequence Step as its own entity (Claude added it to satisfy 3NF).
- Broke: none
- Proof: `xmllint --noout` passes on both logical model files.
- Open: I will update `project-scope.md` and any remaining implementation details later. LinkedIn messages after a channel switch have no template or length limit yet.

## 2026-12-27 - Physical database model
- Did:
  - Gave Claude a definition of a physical data model and a 9-step process, and asked for the model for the tech stack (PostgreSQL). Output: `database-physical-model.drawio`.
  - Asked for the properties to be laid out like a table, with key, name, type and null aligned in columns.
  - Asked what several things mean before deciding on them: `text` vs `char`/`varchar(n)`, `(delete: restrict)`, the indexes on contacts, whether indexes belong in a physical model, and the `CHECK` on follow-ups.
  - Renamed `occurred_at` to `sent_at` (physical model and final logical model v3).
  - Removed the Better Auth tables from the physical model and the User entity from logical v3.
- Decisions and why:
  - `sent_at`: Claude suggested it because Interaction now only holds outbound messages; I chose it from its options.
  - Removed the login tables (`users`, `sessions`, `accounts`, `verifications`): they are decided by Better Auth, not by me. No explanatory line added to the diagram.
  - Removed User from logical v3 for the same reason.
  - Delete behavior (company to contacts `restrict`, contact to follow-ups and interactions `cascade`): keeping Claude's suggestions for now. I have not paid attention to this in the past, so I will work on the app and see the effects in practice.
  - Kept the `CHECK` on step number: it does not seem to hurt and could only help prevent a bug.
- Rejected: none
- Broke: none
- Proof: Claude ran the schema on my local Postgres inside a transaction that was rolled back (nothing saved). It rejected a second `in_sequence` contact per company, a second interaction for one follow-up, step number 6, deleting a company that has contacts, and a duplicate company LinkedIn URL. The "today's tasks" and "emails sent today" example queries returned the expected rows. `xmllint --noout` passes on the diagram.
- Open: `all_contacts` columns are assumed until compared with Supabase. The new tables and the unique constraint on `companies.linkedin_url` are not in the database yet.
