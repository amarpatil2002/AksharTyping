import type { FieldErrors } from "../../../utils/apiError";

const FIELD_NAMES: Record<string, string> = {
  categorygroup: "categoryGroup",
  dateofbirth: "dateOfBirth",
  educationqualification: "educationQualification",
  mobilenumber: "mobileNumber",
  preferredexamids: "preferredExamIds",
  preferredpost: "preferredPost",
  preparationstatus: "preparationStatus",
};

/** Keeps only the errors for inputs that exist in the form. */
export function pickFormFields(
  errors: FieldErrors,
  fields: readonly string[],
): FieldErrors {
  return Object.fromEntries(
    Object.entries(errors).filter(([field]) => fields.includes(field)),
  );
}

/** Normalize backend camelCase/snake_case field names for profile inputs. */
export function mapProfileFieldErrors(errors: FieldErrors): FieldErrors {
  return Object.fromEntries(
    Object.entries(errors).map(([field, message]) => {
      const normalized = field.replace(/\[\d+\]/g, "").split(".")[0];
      const key = normalized.replace(/[_\s-]/g, "").toLowerCase();
      return [FIELD_NAMES[key] ?? normalized, message];
    }),
  );
}
