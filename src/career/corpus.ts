/**
 * The career corpus, synced from the MCP server (scripts/sync-career.ts) into
 * src/data/career.json. Everything on the site that states a career fact
 * (the résumé, the sidebar's role lists, the contact header) reads it from
 * here, so the site and the server can't drift apart.
 */
import career from '../data/career.json';

export interface Highlight {
	id: string;
	resume?: string;
}

export interface Experience {
	id: string;
	org: string;
	title: string;
	location?: string | null;
	start: string;
	end: string | null;
	category: 'professional' | 'volunteer';
	/** Paid role that began as volunteer work; also listed under Volunteering. */
	volunteerFirst?: boolean;
	highlights: Highlight[];
}

export interface Project {
	id: string;
	name: string;
	start: string;
	end: string | null;
	url?: string | null;
	resume?: string;
}

export interface Skill {
	id: string;
	name: string;
	category: string;
	level: string;
}

export interface Education {
	credential: string;
	institution: string;
	start: string;
	end: string;
}

export interface Profile {
	name: string;
	headline?: string;
	location?: string;
	summary?: string;
	phone?: string;
	links?: Record<string, string>;
	education?: Education[];
}

export interface Corpus {
	/** The resume-mcp commit that served this snapshot (see scripts/sync-career.ts). */
	build?: { sha?: string; version?: string };
	profile: Profile;
	experience: Experience[];
	projects: Project[];
	skills: Skill[];
}

export const corpus = career as unknown as Corpus;

/** tel: href for a US number written any way ("203.767.1098", "+1 203…"). */
export function telHref(phone: string): string {
	const digits = phone.replace(/\D/g, '');
	return `tel:+${digits.length === 10 ? `1${digits}` : digits}`;
}
