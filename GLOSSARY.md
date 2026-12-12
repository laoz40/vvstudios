# VV Studios

VV Studios sells recording sessions and packages. Studio staff manage scheduling, payments, editing, and delivery in the dashboard.

## Language

### Sessions and packages

**Session**:
A studio recording appointment at a specific date and time. A customer can buy it on its own or schedule it through a package.
_Avoid_: Booking when referring to the appointment

**Booking**:
The database term for the record that represents a session and tracks its status. The record can exist while checkout is still pending or after it has been abandoned.

**Package**:
The purchase of a fixed number of session slots. Customers pay for the package before choosing a date and time for each session.
_Avoid_: Multi-booking (former name)

**Package session**:
A session that uses one slot from a package. Cancelling it before it takes place frees that slot for another session under the same package.

**Package capacity**:
The total number of slots a package covers. A confirmed session uses one slot even if its confirmation email fails.

**Recording space**:
The studio setup selected for the session, such as Table Setup, Armchair Setup, or Music Setup.

**Add-on**:
An optional extra for a recording session, such as a teleprompter, editing, or Remote Podcast.

**Dashboard add-on labels**:
Short display names that save space in the dashboard. Use the add-on name when discussing what the customer selected.

| Dashboard label | Add-on name |
| --- | --- |
| Remote | Remote Podcast |
| 4K | 4K UHD Recording |
| Tele | Teleprompter |
| Rough Cut | Essential Edit |
| Full Edit | Complete Edit |
| Vol Clips | Clip Volume Pack |
| HC Clips | Handcrafted Clips |

**Rough Cut**:
The customer-facing name for the editing add-on known internally as **Essential Edit**.

### Scheduling

**Availability**:
The times a customer can choose for a session. Studio hours, advance notice, buffers, and existing commitments all affect availability.

**Slot reservation**:
A temporary hold on a specific studio time while a session is being confirmed or rescheduled.

**Package scheduling link**:
The private link a customer uses to schedule and manage the sessions in a paid package.

**Reschedule link**:
The private link a customer uses to change the date and time of an existing session.

### Billing

**Account name**:
The name the customer supplies for billing. It can differ from the contact person's name.

**Receipt**:
A record of payment sent to the customer after they pay upfront for a session or package.

**Legacy invoice**:
A payment request from the old pay-later process. Staff can download the original invoice and any saved legacy custom invoices for those older bookings.
_Avoid_: Invoice or custom invoice without the legacy context

**Stripe invoice**:
A payment request that Stripe sends to the customer for a charge after checkout. An **edit invoice**, sometimes called a **Stripe custom invoice**, covers the extra cost of a change to an already-paid session or package, such as adding an add-on or extending a session.

**Package adjustment**:
The final calculation of charges for Remote Podcast use across completed package sessions. A charge creates a **package adjustment invoice**.

### Studio operations

**Inbox**:
The dashboard view of unarchived sessions or packages that staff can work through.

**Archived**:
A session or package removed from the Inbox and retained in the corresponding All view.

**Contractor**:
A person who takes on studio editing work, managed under the Contractors view in the admin dashboard.
_Avoid_: Employee

**Editor assignment**:
Assigning one editor to a session's post-production, including all of its edits.

**Studio editing voice**:
In customer-facing UI and emails, refer to the studio doing the edits (for example, "our studio" or "VV Studios").
_Avoid_: Referring to "editors" or "your editor" in customer-facing copy

**Edit status**:
The stage of post-production for a session or an individual edit. The session's overall edit status shows whether work has started, is still underway, or is complete.

**Edit**:
The post-production work for one purchased item of an editing add-on. For example, when a client buys Complete Edit for two episodes in one session, each episode has its own edit status and delivery.

**Legacy edit**:
An edit for a session that already had an editor and unfinished editing work when per-edit delivery rolled out. An admin delivers it to the client, and the client receives no revision allowance.

**Admin review**:
When an editor without direct client-send permission (for example, while on probation) submits edited deliverables to a studio admin to review before passing them on to the client. Shown as **Admin review** in the admin dashboard and as **Sent** in the editor dashboard.

**Client review**:
Submitting deliverables directly to the client (rather than for admin review) and the post-delivery period while a client's revision window is open. Delivered edits stay in **Sent** status with a small indicator while revision requests are still open, and active sessions with all edits delivered show **Awaiting feedback**.

**Revision**:
The updated editing work produced and delivered by the studio to address a client's revision request. Use **Free revisions** and **Extra revisions** in customer-facing copy.
_Avoid_: Using "revision" for the client's submitted notes before the editor has done the work, or "feedback" in customer-facing copy

**Revision request**:
A batch of timestamped notes submitted by a client on a delivered edit through their private revision link asking for changes, before the revision is completed and delivered.

**Free revisions**:
The customer-facing term for the revision rounds included with an edit based on its add-on (1 round for Rough Cut and Clip Volume Pack; 2 rounds for Complete Edit and Handcrafted Clips).

**Extra revisions**:
The customer-facing term for additional paid revision rounds available after free rounds are used ($50 AUD incl. GST per round, up to 5 extra rounds per edit).

**Revision Round**:
One cycle of a client's revision request (which can include as many timestamped notes as needed) and the studio's delivered revision for a single edit. Capitalise as **Revision Round** when used as a named term in customer-facing copy so it is clearly distinguished from individual timestamps, and use "round" / "rounds" in allowances and pricing.

**Raw media**:
The original recordings from a session that editors use as source material.

**Deliverables**:
The finished files the studio sends to the customer, such as edited recordings or clips.

**Client assets**:
Materials a client supplies for editing and can reuse across sessions, such as brand assets.

**Session Drive folders**:
The Drive folders for a session's raw media and deliverables.
_Avoid_: Session workspace
