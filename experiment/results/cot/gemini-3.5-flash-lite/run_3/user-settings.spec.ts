import { User } from "../../../src/models/user";

describe("User Settings", () => {
  let user: User;

  beforeEach(() => {
    cy.task("db:seed");
    // Fetch a test user from the database to log in with
    cy.database("find", "users", { username: "healthcheck" }).then((u: User) => {
      user = u;
      cy.loginByXstate(user.username);
    });
  });

  it("renders user settings form with existing user data", () => {
    // Navigate to User Settings via UI or sidebar
    cy.getBySel("sidenav-user-settings").click();

    // Verify form fields are pre-populated with user data
    cy.getBySel("user-settings-firstName-input").should("have.value", user.firstName);
    cy.getBySel("user-settings-lastName-input").should("have.value", user.lastName);
    cy.getBySel("user-settings-email-input").should("have.value", user.email);
    cy.getBySel("user-settings-phoneNumber-input").should("have.value", user.phoneNumber);
  });

  it("displays validation errors for invalid input", () => {
    cy.getBySel("sidenav-user-settings").click();

    // Clear and enter invalid email and phone number
    cy.getBySel("user-settings-email-input").clear().type("invalid-email");
    cy.getBySel("user-settings-phoneNumber-input").clear().type("abc");

    // Submit button should be disabled when form is invalid
    cy.getBySel("user-settings-submit").should("be.disabled");

    // Verify error messages appear
    cy.contains("Must contain a valid email address").should("be.visible");
    cy.contains("Phone number is not valid").should("be.visible");
  });

  it("successfully updates user settings", () => {
    cy.getBySel("sidenav-user-settings").click();

    const newFirstName = "UpdatedFirstName";
    const newLastName = "UpdatedLastName";
    const newEmail = "updated.email@example.com";
    const newPhoneNumber = "9998887777";

    // Update form fields
    cy.getBySel("user-settings-firstName-input").clear().type(newFirstName);
    cy.getBySel("user-settings-lastName-input").clear().type(newLastName);
    cy.getBySel("user-settings-email-input").clear().type(newEmail);
    cy.getBySel("user-settings-phoneNumber-input").clear().type(newPhoneNumber);

    // Submit the form
    cy.getBySel("user-settings-submit").click();

    // Verify inputs reflect the updated values after submission
    cy.getBySel("user-settings-firstName-input").should("have.value", newFirstName);
    cy.getBySel("user-settings-lastName-input").should("have.value", newLastName);
    cy.getBySel("user-settings-email-input").should("have.value", newEmail);
    cy.getBySel("user-settings-phoneNumber-input").should("have.value", newPhoneNumber);
  });
});
