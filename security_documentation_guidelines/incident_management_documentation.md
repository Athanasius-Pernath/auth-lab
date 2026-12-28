# Three standards of security documentation

A framework description of security reports, aimed to be utilized as an agentic skill for LLM to effectively create precise documentation from incident alert to event report.

### Timeline
During capture of event or first draft of report, dilligently mark the timeline across each event or detail preserving chronological backtrace.

### Clear and precise description
Allow various stakeholders, custodians to easily understand the document by employing plain language, using few words effectively to pinpoint ojects and subjects, cite evidence in a reader friendly manner.

Draw from a pool of commonly understood terminology/pre-defined glossary. E.g. [C.L.E.A.R Glossary](https://assured-methodology.vercel.app/docs/glossaries/clear/), [Assured Terms](https://assured-methodology.vercel.app/docs/glossaries/assured/)

### Format/Structure
**Uniform** structure across reports allows more effective scanning of process details. 

# Types of documentation

To understand the terminology used, here is the description of the pipeline from system event to event report.

System: - (Monitors) -> Event - if significant -> Record event - if triggers Treshold -> Alert - if disrupt/misuse -> Trigger Incident Response - if sufficiently addressed -> Close via Event Report

### Alert Reports

Alert reports describe all aspects of a analysis for closed alert ( a notification triggered by a preset condition ).

Alert Reports can contain one or more events which the alert triggered on.

### Incident Response

Incidents are disrupts or misuse of service beyond the intended or expected threshold.
According to ISO 20000 incidents need to be
1. Recorded and classified.
2. Prioritized, taking into consideration impact and urgency.
3. Escalated, if needed.
4. Resolved.
5. Closed through an established process.

Incidents can occur without alerts, i.e. from ticket system, reported by a user.

### Handoff Packet

When an incident is escalated ( moved to another team/custodian ) a handoff packet can be used to allow briefing of the alerts/incident that using a quick summary of key points. 


### Event Report

An event report achieves closure on a closed incident response / alert report. It does NOT report on individual system events, the type that is monitored to trigger alerts!

It's purpose is to turn hindsight into foresight by summarizing the type of alert, impact, actions taken and lessons learned.  

Allows to demonstrate a qualifiable and quantifiable measure of security measures to stakeholders.

# Templates

[Alert Report](templates/alert_report.md)

[Event Report](templates/event_report.md)

[Handoff Packet](templates/handoff_packet.md)


# Anonymously sharing alerts/events

When reports are sufficiently standardized with sections using only a set of variable options instead of free text, PSI (Private Set Intersection) can be used on those sections to calculate overlap between incidents in companies without revealing specific information about alerts/incident reports.
