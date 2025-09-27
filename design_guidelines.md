# Croquet Scoring App Design Guidelines

## Design Approach
**Reference-Based Approach**: Drawing inspiration from sports scoring apps like ESPN and specialized croquet applications, combined with clean mobile-first design patterns from modern sports tracking interfaces.

## Core Design Elements

### Color Palette
**Primary Colors:**
- Croquet Green: 120 40% 25% (deep croquet lawn green)
- Field Green: 110 50% 35% (brighter field accent)
- White: 0 0% 98% (clean backgrounds)

**Dark Mode:**
- Background: 120 15% 8% (dark green-tinted)
- Surface: 120 10% 12% (elevated surfaces)
- Text: 0 0% 95% (high contrast text)

**Accent Colors:**
- Warning/Deadness: 0 70% 50% (red for dead ball status)
- Active Player: 45 90% 55% (golden yellow for current turn)
- Wicket Progress: 200 60% 45% (blue for completed wickets)

### Typography
- **Primary Font**: Inter (via Google Fonts CDN)
- **Display Font**: Roboto Slab (for headers and numbers)
- Font sizes: text-sm, text-base, text-lg, text-xl, text-2xl

### Layout System
**Spacing Units**: Consistent use of Tailwind units 2, 4, 6, and 8 (p-2, m-4, gap-6, h-8)
- Mobile-first responsive design
- Single-column layout for mobile
- Card-based component structure

### Component Library

**Core Components:**
- **Player Cards**: Rounded cards showing player name, current wicket, and deadness status
- **Field Map**: Interactive SVG-based croquet court with numbered wickets (1-9)
- **Wicket Tracker**: Linear progress indicator with numbered steps
- **Deadness Matrix**: Grid showing player-vs-player dead ball status
- **Game Controls**: Primary action buttons for wicket advancement and game management

**Navigation:**
- Bottom tab navigation for mobile
- Tabs: Game, Field Map, Players, Share, API

**Forms:**
- Clean input fields with proper mobile keyboard types
- Add/remove player controls with icon buttons

**Data Displays:**
- Real-time score updates
- Live field position markers
- Deadness status indicators with color coding

**Overlays:**
- Share match modal with QR code and link
- Game settings drawer
- API documentation overlay

### Visual Field Map
- **Layout**: Traditional 9-wicket double diamond pattern
- **Wickets**: Numbered circles (1-9) positioned accurately
- **Player Markers**: Colored dots showing current positions
- **Court Boundaries**: Subtle border lines
- **Interactive Elements**: Tap wickets to advance players

### Match Sharing Interface
- **Share Button**: Prominent floating action button
- **QR Code**: Generated for easy mobile sharing
- **Link Copy**: One-tap URL copying functionality
- **Spectator View**: Read-only interface with live updates

### Mobile Optimization
- Touch-friendly button sizes (minimum 44px)
- Swipe gestures for player navigation
- Optimized for one-handed use
- Fast loading with minimal animations

### Accessibility
- High contrast ratios for outdoor visibility
- Large touch targets for field use
- Clear visual hierarchy
- Screen reader support for all game states

This design creates a professional, tournament-ready croquet scoring application that balances traditional sport aesthetics with modern mobile usability.