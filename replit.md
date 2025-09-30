# Croquet Scoring App

## Overview

This is a modern web application for scoring croquet games (both 9-wicket and 6-wicket), built with React, TypeScript, and Express. The app provides an intuitive interface for tracking player progress through either the standard USCA 9-wicket course layout or the international 6-wicket layout, managing deadness states between players, and sharing live game updates with spectators. It features a mobile-first design inspired by sports scoring apps like ESPN, with clean visual field maps showing wicket positions and real-time game state.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
The client-side is built with React 18 and TypeScript, using Vite for development and bundling. The architecture follows a component-based design with:

- **UI Framework**: Radix UI primitives with shadcn/ui components for consistent, accessible interface elements
- **Styling**: Tailwind CSS with custom croquet-themed color palette and mobile-first responsive design
- **State Management**: React hooks for local state, TanStack Query for server state management
- **Routing**: Wouter for lightweight client-side routing
- **Data Fetching**: Custom API client with fetch-based HTTP requests

### Backend Architecture
The server uses Express.js with TypeScript in ESM module format:

- **API Structure**: RESTful endpoints with `/api` prefix for game and match operations
- **Data Storage**: In-memory storage interface with pluggable implementation (currently MemStorage class)
- **Session Management**: Express sessions with PostgreSQL store support via connect-pg-simple
- **Development**: Hot module replacement via Vite integration in development mode

### Data Model Design
The application centers around two main entities:

- **Game**: Contains players, current turn state, field type, wicket layout, and game status
- **Match**: Wraps a game with sharing capabilities, spectator count, and optional share codes
- **Player**: Tracks name, color, current wicket position, completion status, and deadness relationships

The app supports two field types:
- **9-wicket**: USCA standard layout with double-diamond configuration on a 100×100 field
- **6-wicket**: International layout with 4 corner wickets and 2 centered wickets on an 84×105 field

### Component Architecture
Key UI components include:

- **CroquetField**: Interactive SVG-based field visualization for 9-wicket games with clickable wickets
- **CroquetField6Wicket**: Separate interactive SVG-based field visualization for 6-wicket games with 84×105 dimensions
- **PlayerCard**: Player status display with action buttons for wicket advancement and deadness management
- **GameControls**: Turn management and game state controls
- **MatchShare**: Dialog for generating and managing spectator share codes
- **SpectatorView**: Read-only game viewing interface for shared matches

### Development Tools
The project uses modern development tooling:

- **TypeScript**: Strict type checking with shared schemas between client and server
- **ESLint/Prettier**: Code quality and formatting
- **Drizzle**: Database schema management and migrations
- **PostCSS**: CSS processing with Autoprefixer

## External Dependencies

### UI and Design
- **Radix UI**: Accessible component primitives for dialogs, popovers, tabs, and form controls
- **Tailwind CSS**: Utility-first CSS framework with custom design system
- **Lucide React**: Icon library for consistent iconography
- **Google Fonts**: Inter and Roboto Slab fonts via CDN

### Data Management
- **TanStack Query**: Server state management, caching, and synchronization
- **Zod**: Runtime type validation and schema parsing
- **Drizzle ORM**: Database query builder and schema management

### Database
- **Neon Database**: Serverless PostgreSQL database via @neondatabase/serverless
- **PostgreSQL**: Primary database for persistent storage (configured but using in-memory storage currently)

### Development and Build
- **Vite**: Build tool and development server with React plugin
- **Replit Plugins**: Development banner, error overlay, and cartographer for Replit integration
- **TypeScript**: Static type checking across the entire codebase

### Utilities
- **date-fns**: Date manipulation and formatting
- **clsx/class-variance-authority**: Conditional CSS class management
- **nanoid**: Unique ID generation for entities