const fr = {
  // App
  invalidRequest: "La demande n'est pas valide, veuillez recharger la page et réessayer.",
  bodyTooLarge: "L'envoi est trop volumineux, 5 Mo au maximum.",
  notFound: "Ressource introuvable.",
  unexpectedError: "Une erreur inattendue est survenue, veuillez réessayer.",
  // Auth
  tooManySignIns: "Trop de tentatives de connexion. Réessayez dans quelques minutes.",
  wrongCredentials: "Identifiant ou mot de passe incorrect.",
  accountDisabled: "Ce compte est désactivé.",
  loginRequired: "Saisissez votre identifiant.",
  passwordRequired: "Saisissez votre mot de passe.",
  wrongCurrentPassword: "Le mot de passe actuel est incorrect.",
  newPasswordTooShort: "Le nouveau mot de passe doit contenir au moins 10 caractères.",
  newPasswordTooLong: "Le nouveau mot de passe ne doit pas dépasser 200 caractères.",
  sessionExpired: "Votre session a expiré, veuillez vous reconnecter.",
  passwordChangeRequired: "Vous devez d'abord choisir un mot de passe.",
  forbiddenForRole: "Action non autorisée pour votre rôle.",
  // Users
  accountNotFound: "Compte introuvable.",
  firstNameRequired: "Indiquez un prénom.",
  lastNameRequired: "Indiquez un nom.",
  firstNameTooLong: "Le prénom ne doit pas dépasser 100 caractères.",
  lastNameTooLong: "Le nom ne doit pas dépasser 100 caractères.",
  ownAccountLocked: "Vous ne pouvez pas désactiver votre propre compte ni changer son rôle.",
  nothingToChange: "Rien à modifier.",
  ownAccountReset: "Changez votre mot de passe depuis « Mon mot de passe ».",
  // Courses
  courseNotFound: "Formation introuvable.",
  courseArchived: "Impossible de modifier cette formation car elle est archivée.",
  titleRequired: "Indiquez un titre.",
  titleTooLong: "Le titre ne doit pas dépasser 200 caractères.",
  descriptionRequired: "Indiquez une description.",
  descriptionTooLong: "La description ne doit pas dépasser 5 000 caractères.",
  capacityInvalid: "La capacité doit être un nombre entier de places, entre 1 et 10 000.",
  periodStartInvalid: "Indiquez une date de début valide.",
  periodEndInvalid: "Indiquez une date de fin valide.",
  periodEndBeforeStart: "La date de fin ne peut pas précéder la date de début.",
  imageNotFound: "Image introuvable.",
  imageTooLarge: "L'image ne doit pas dépasser 5 Mo.",
  imageFormat: "L'image doit être au format JPEG, PNG ou WebP.",
  // Criteria
  criterionNotFound: "Critère introuvable.",
  criteriaChanged: "Les critères ont changé entre-temps, veuillez recharger la page.",
  criterionChanged: "Ce critère a changé entre-temps, veuillez recharger la page.",
  markLabelRequired: "Chaque note doit avoir un libellé.",
  markLabelTooLong: "Le libellé d'une note ne doit pas dépasser 100 caractères.",
  markValueInvalid: "La valeur d'une note doit être un nombre entier entre -9 et 9.",
  tooFewMarks: "Un critère doit avoir au moins deux notes.",
  tooManyMarks: "Un critère ne peut pas avoir plus de dix notes.",
  duplicateMarkValue: "Deux notes d'un même critère ne peuvent pas avoir la même valeur.",
  // Applications
  applicationNotFound: "Candidature introuvable.",
  courseCriteriaChanged: "Les critères de cette formation ont changé, veuillez recharger la page.",
  applicantLastNameRequired: "Indiquez le nom du candidat.",
  applicantFirstNameRequired: "Indiquez le prénom du candidat.",
  commentTooLong: "Le commentaire ne doit pas dépasser 5 000 caractères.",
  gridLocked: "Impossible de modifier cette grille car {name} la modifie déjà.",
  gridNotLocked:
    "Impossible d'enregistrer cette grille car elle n'est plus ouverte en modification, veuillez la rouvrir.",
  // Trash
  notInTrash: "Cet élément n'est plus dans la corbeille.",
  restoreCourseDeleted:
    "Impossible de restaurer cet élément car la formation « {course} » est dans la corbeille, veuillez d'abord la restaurer.",
  restoreCourseArchived:
    "Impossible de restaurer cet élément car la formation « {course} » est archivée, veuillez d'abord la désarchiver.",
  // Ranking export
  csvFileName: "{course}-classement-{date}.csv",
  csvRank: "Rang",
  csvOutcome: "Résultat",
  csvNumber: "N°",
  csvLastName: "Nom",
  csvFirstName: "Prénom",
  csvScore: "Score",
  csvComment: "Commentaire",
  accepted: "Acceptée",
  waiting: "Liste d'attente",
};

export type MessageKey = keyof typeof fr;

const en: Record<MessageKey, string> = {
  invalidRequest: "The request is not valid, please reload the page and try again.",
  bodyTooLarge: "The upload is too large, 5 MB at most.",
  notFound: "Resource not found.",
  unexpectedError: "An unexpected error occurred, please try again.",
  tooManySignIns: "Too many sign-in attempts. Try again in a few minutes.",
  wrongCredentials: "Incorrect username or password.",
  accountDisabled: "This account is disabled.",
  loginRequired: "Enter your username.",
  passwordRequired: "Enter your password.",
  wrongCurrentPassword: "The current password is incorrect.",
  newPasswordTooShort: "The new password must be at least 10 characters long.",
  newPasswordTooLong: "The new password must not exceed 200 characters.",
  sessionExpired: "Your session has expired, please sign in again.",
  passwordChangeRequired: "You must choose a password first.",
  forbiddenForRole: "This action is not allowed for your role.",
  accountNotFound: "Account not found.",
  firstNameRequired: "Enter a first name.",
  lastNameRequired: "Enter a last name.",
  firstNameTooLong: "The first name must not exceed 100 characters.",
  lastNameTooLong: "The last name must not exceed 100 characters.",
  ownAccountLocked: "You cannot deactivate your own account or change its role.",
  nothingToChange: "Nothing to change.",
  ownAccountReset: "Change your password from “My password”.",
  courseNotFound: "Course not found.",
  courseArchived: "This course cannot be changed because it is archived.",
  titleRequired: "Enter a title.",
  titleTooLong: "The title must not exceed 200 characters.",
  descriptionRequired: "Enter a description.",
  descriptionTooLong: "The description must not exceed 5,000 characters.",
  capacityInvalid: "The capacity must be a whole number of places, between 1 and 10,000.",
  periodStartInvalid: "Enter a valid start date.",
  periodEndInvalid: "Enter a valid end date.",
  periodEndBeforeStart: "The end date cannot be before the start date.",
  imageNotFound: "Image not found.",
  imageTooLarge: "The image must not exceed 5 MB.",
  imageFormat: "The image must be a JPEG, PNG or WebP file.",
  criterionNotFound: "Criterion not found.",
  criteriaChanged: "The criteria have changed in the meantime, please reload the page.",
  criterionChanged: "This criterion has changed in the meantime, please reload the page.",
  markLabelRequired: "Each mark needs a label.",
  markLabelTooLong: "A mark's label must not exceed 100 characters.",
  markValueInvalid: "A mark's value must be a whole number between -9 and 9.",
  tooFewMarks: "A criterion needs at least two marks.",
  tooManyMarks: "A criterion cannot have more than ten marks.",
  duplicateMarkValue: "Two marks of the same criterion cannot have the same value.",
  applicationNotFound: "Application not found.",
  courseCriteriaChanged: "The criteria of this course have changed, please reload the page.",
  applicantLastNameRequired: "Enter the applicant's last name.",
  applicantFirstNameRequired: "Enter the applicant's first name.",
  commentTooLong: "The comment must not exceed 5,000 characters.",
  gridLocked: "This grid cannot be changed because {name} is already editing it.",
  gridNotLocked:
    "This grid cannot be saved because it is no longer open for editing, please open it again.",
  notInTrash: "This item is no longer in the trash.",
  restoreCourseDeleted:
    "This item cannot be restored because the course “{course}” is in the trash, please restore it first.",
  restoreCourseArchived:
    "This item cannot be restored because the course “{course}” is archived, please unarchive it first.",
  csvFileName: "{course}-ranking-{date}.csv",
  csvRank: "Rank",
  csvOutcome: "Outcome",
  csvNumber: "No.",
  csvLastName: "Last name",
  csvFirstName: "First name",
  csvScore: "Score",
  csvComment: "Comment",
  accepted: "Accepted",
  waiting: "Waiting list",
};

export const catalogs = { fr, en };
export type Lang = keyof typeof catalogs;
/** The first one is the default. */
export const languages = Object.keys(catalogs) as Lang[];

/**
 * Message keys, given to `HTTPException` and to Zod in place of a text: `onError` translates them in
 * the request's language. Parameters of a message (`{name}`) go in the exception's `cause`.
 */
export const msg = Object.fromEntries(Object.keys(fr).map((key) => [key, key])) as {
  [K in MessageKey]: K;
};

/**
 * A message that is not a key (Hono's own) is returned as is. No language outside `/api`, where the
 * detector does not run: the default one.
 */
export function translate(
  lang: Lang | undefined,
  message: string,
  params?: Record<string, string>,
) {
  const catalog: Record<string, string> = catalogs[lang ?? "fr"];
  const text = Object.hasOwn(catalog, message) ? (catalog[message] as string) : message;
  return text.replace(/\{(\w+)\}/g, (_, name: string) => params?.[name] ?? "");
}
