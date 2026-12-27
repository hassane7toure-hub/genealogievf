import type { ConfidentialityLevel, FamilyBranch, Gender, ParentRole, Person } from "@prisma/client";
import { personLifeSpan, personTreeName } from "@/lib/genealogy/format";

type PersonForTree = Person & {
  familyBranch: FamilyBranch | null;
  parentLinks: { parentId: string; childId: string }[];
  childLinks: { parentId: string; childId: string; parentRole?: ParentRole }[];
  spouseLinksAsA: { personIdA: string; personIdB: string }[];
  spouseLinksAsB: { personIdA: string; personIdB: string }[];
};

export type TreeSpouse = { id: string; displayName: string };

export type TreeNode = {
  id: string;
  displayName: string;
  otherNames: string | null;
  lifeSpan: string;
  gender: Gender;
  branchName: string | null;
  confidentialityLevel: ConfidentialityLevel;
  isLineageRoot: boolean;
  hiddenDescendantCount: number;
  motherId: string | null;
  motherName: string | null;
  spouses: TreeSpouse[];
  children: TreeNode[];
};

const CONFIDENTIALITY_ORDER: Record<ConfidentialityLevel, number> = {
  C0: 0,
  C1: 1,
  C2: 2,
  C3: 3,
};

function childrenByParentMap(people: PersonForTree[]) {
  const childrenByParent = new Map<string, string[]>();

  for (const person of people) {
    for (const link of person.parentLinks) {
      const list = childrenByParent.get(link.parentId) ?? [];
      if (!list.includes(link.childId)) {
        list.push(link.childId);
      }
      childrenByParent.set(link.parentId, list);
    }
  }

  return childrenByParent;
}

function nextAncestorId(person: PersonForTree | undefined, knownIds: Set<string>): string | null {
  const fatherLink = person?.childLinks.find((link) => link.parentRole === "FATHER") ?? person?.childLinks[0];
  if (!fatherLink || !knownIds.has(fatherLink.parentId)) return null;
  return fatherLink.parentId;
}

/** Du membre choisi vers le premier ancêtre connu, puis inversé : ancêtre d'abord. */
export function ancestorChain(people: PersonForTree[], startId: string): string[] {
  const byId = new Map(people.map((person) => [person.id, person]));
  const knownIds = new Set(byId.keys());
  const ascending: string[] = [];
  let currentId: string | null = startId;
  const seen = new Set<string>();

  while (currentId && byId.has(currentId) && !seen.has(currentId)) {
    seen.add(currentId);
    ascending.push(currentId);
    currentId = nextAncestorId(byId.get(currentId), knownIds);
  }

  return ascending.reverse();
}

export function findPaternalApex(people: PersonForTree[], startId: string): string {
  return ancestorChain(people, startId)[0] ?? startId;
}

/** Une seule colonne : le premier ancêtre, puis chaque parent direct, jusqu'au membre choisi. */
export function buildAncestorLine(
  people: PersonForTree[],
  focusId: string,
  lineageRootId?: string,
): TreeNode | null {
  const byId = new Map(people.map((person) => [person.id, person]));
  const chain = ancestorChain(people, focusId);
  if (chain.length === 0 || !byId.has(focusId)) return null;

  const apexId = chain[0];
  const officialRoot = lineageRootId ?? apexId;

  const toNode = (index: number): TreeNode => {
    const person = byId.get(chain[index]);
    if (!person) {
      throw new Error("Ancêtre absent de la lignée visible.");
    }
    const hasChild = index < chain.length - 1;

    return {
      id: person.id,
      displayName: personTreeName(person),
      otherNames: person.otherNames,
      lifeSpan: personLifeSpan(person),
      gender: person.gender,
      branchName: person.familyBranch?.name ?? null,
      confidentialityLevel: person.confidentialityLevel,
      isLineageRoot: person.id === apexId || person.id === officialRoot,
      hiddenDescendantCount: 0,
      motherId: null,
      motherName: null,
      spouses: [],
      children: hasChild ? [toNode(index + 1)] : [],
    };
  };

  return toNode(0);
}

export function buildDescendantTree(
  people: PersonForTree[],
  rootId: string,
  lineageRootId?: string,
): TreeNode | null {
  const byId = new Map(people.map((person) => [person.id, person]));
  const childrenByParent = childrenByParentMap(people);
  const officialRoot = lineageRootId ?? rootId;

  const walk = (id: string, ancestry: Set<string>): TreeNode | null => {
    const person = byId.get(id);
    if (!person) return null;
    if (ancestry.has(id)) return null;

    const nextAncestry = new Set(ancestry);
    nextAncestry.add(id);

    const spouseIds = [
      ...person.spouseLinksAsA.map((link) => link.personIdB),
      ...person.spouseLinksAsB.map((link) => link.personIdA),
    ];

    const motherLink = person.childLinks.find((link) => link.parentRole === "MOTHER");
    const mother = motherLink ? byId.get(motherLink.parentId) : undefined;

    const childIds = childrenByParent.get(id) ?? [];
    const children = childIds
      .map((childId) => walk(childId, nextAncestry))
      .filter((node): node is TreeNode => Boolean(node))
      .sort((a, b) => {
        if (a.id === "person-almamy-samory-toure") return -1;
        if (b.id === "person-almamy-samory-toure") return 1;
        const rank = CONFIDENTIALITY_ORDER[a.confidentialityLevel] - CONFIDENTIALITY_ORDER[b.confidentialityLevel];
        if (rank !== 0) return rank;
        return a.id.localeCompare(b.id, "en", { numeric: true });
      });

    return {
      id: person.id,
      displayName: personTreeName(person),
      otherNames: person.otherNames,
      lifeSpan: personLifeSpan(person),
      gender: person.gender,
      branchName: person.familyBranch?.name ?? null,
      confidentialityLevel: person.confidentialityLevel,
      isLineageRoot: person.id === officialRoot,
      hiddenDescendantCount: childIds.filter((childId) => !byId.has(childId)).length,
      motherId: mother?.id ?? null,
      motherName: mother ? personTreeName(mother) : null,
      spouses: spouseIds
        .map((spouseId) => byId.get(spouseId))
        .filter((spouse): spouse is PersonForTree => Boolean(spouse))
        .map((spouse) => ({ id: spouse.id, displayName: personTreeName(spouse) })),
      children,
    };
  };

  return walk(rootId, new Set());
}

export function filterTreeByBranch(node: TreeNode, branchName: string): TreeNode | null {
  const children = node.children
    .map((child) => filterTreeByBranch(child, branchName))
    .filter((child): child is TreeNode => Boolean(child));
  if (node.branchName !== branchName && children.length === 0) return null;
  return { ...node, children };
}

export function prepareVisibleTree(
  people: PersonForTree[],
  lineageRootId: string | null | undefined,
  requestedPersonId?: string,
  view?: string,
) {
  const requested = requestedPersonId?.trim() || null;
  if (requested && !people.some((person) => person.id === requested)) {
    return { tree: null, detached: [], focusedId: null, startId: null, unknown: true as const, lineageOnly: false as const };
  }
  const focusedId = requested;
  if (focusedId && view === "descendants") {
    const tree = buildDescendantTree(people, focusedId, lineageRootId ?? focusedId);
    return { tree, detached: [], focusedId, startId: focusedId, unknown: false as const, lineageOnly: false as const };
  }
  if (focusedId) {
    const tree = buildAncestorLine(people, focusedId, lineageRootId ?? undefined);
    return { tree, detached: [], focusedId, startId: focusedId, unknown: false as const, lineageOnly: true as const };
  }

  const startId = lineageRootId ? findPaternalApex(people, lineageRootId) : null;
  const tree = startId ? buildDescendantTree(people, startId, lineageRootId ?? startId) : null;
  const detached = unattachedPeople(people, startId);
  return { tree, detached, focusedId, startId, unknown: false as const, lineageOnly: false as const };
}

export function unattachedPeople(people: PersonForTree[], treeRootId: string | null): PersonForTree[] {
  if (!treeRootId) return people;
  const attached = new Set<string>();
  const childrenByParent = childrenByParentMap(people);
  const byId = new Map(people.map((person) => [person.id, person]));

  const stack = [treeRootId];
  while (stack.length > 0) {
    const id = stack.pop();
    if (!id || attached.has(id)) continue;
    attached.add(id);
    const person = byId.get(id);
    if (person) {
      for (const link of [...person.spouseLinksAsA, ...person.spouseLinksAsB]) {
        attached.add(link.personIdA);
        attached.add(link.personIdB);
      }
    }
    for (const childId of childrenByParent.get(id) ?? []) {
      stack.push(childId);
    }
  }

  return people.filter((person) => !attached.has(person.id));
}
