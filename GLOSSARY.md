# Zen Tab Closer

Closes the tabs you have stopped using in Zen Browser. These terms say when a tab closes and when it doesn't.

## Language

**Inactive time**:
How long it has been since a tab was last on screen, last a **protected tab**, or last **reset**, whichever is most recent.
_Avoid_: The wait, idle time, countdown

**Inactivity limit**:
The **inactive time** at which a tab closes.
_Avoid_: Idle limit, timeout

**Inactive tab**:
A tab whose **inactive time** has reached the **inactivity limit**.
_Avoid_: Old tab, unused tab, expired tab

**Protected tab**:
A tab that stays open and gathers no **inactive time**: one that is pinned, an Essential, playing sound or on screen.
_Avoid_: Kept tab, tab in use

**Reset**:
The moment every tab's **inactive time** goes back to zero. It happens on installing the extension, and for as long as more than one window is open.
_Avoid_: Starting over, grace period
