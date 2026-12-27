/// <reference types="cypress" />

// cypress/tests/ui/user-settings.spec.ts
import { User } from "../../src/models/user";

describe("User Settings", () => {
  const username = "user1";
  const password = Cypress.env("defaultPassword") as string;
  let user: User;

  before(() => {
    // Seed the database once for the whole suite
    cy.task("db:seed");
  });

  beforeEach(() => {
    // Get the user from the test data endpoint
    cy.database("find", "users", { username }).then((results) => {
      user = results[0];
    });

    // Login via XState (uses the auth machine)
    cy.loginByXstate(username, password);
  });

  afterEach(() => {
    // Logout after each test
    cy.logoutByXstate();
  });

  it("renders the form with the current user values", () => {
    cy.getBySel("user-settings-form").should("be.visible");

    cy.getBySel("user-settings-firstName-input")
      .should("have.value", user.firstName);
    cy.getBySel("user-settings-lastName-input")
      .should("have.value", user.lastName);
    cy.getBySel("user-settings-email-input")
      .should("have.value", user.email);
    cy.getBySel("user-settings-phoneNumber-input")
      .should("have.value", user.phoneNumber);
  });

  it("shows validation errors when required fields are empty or invalid", () => {
    // Clear first name
    cy.getBySel("user-settings-firstName-input").clear();
    // Invalid email
    cy.getBySel("user-settings-email-input")
      .clear()
      .type("not-an-email");
    // Invalid phone number
    cy.getBySel("user-settings-phoneNumber-input")
      .clear()
      .type("abc");

    // Submit button should be disabled
    cy.getBySel("user-settings-submit").should("be.disabled");

    // Attempt to submit (should not trigger API call)
    cy.getBySel("user-settings-submit").click({ force: true });

    // Error messages
    cy.getBySel("user-settings-firstName-input")
      .parent()
      .find(".MuiFormHelperText-root")
      .should("contain", "Enter a first name");

    cy.getBySel("user-settings-email-input")
      .parent()
      .find(".MuiFormHelperText-root")
      .should("contain", "Must contain a valid email address");

    cy.getBySel("user-settings-phoneNumber-input")
      .parent()
      .find(".MuiFormHelperText-root")
      .should("contain", "Phone number is not valid");
  });

  it("updates the user profile successfully", () => {
    const newFirstName = "UpdatedFirst";
    const newLastName = "UpdatedLast";
    const newEmail = "updated@example.com";
    const newPhone = "+1 555 123 4567";

    // Intercept the PATCH request to /users/:id
    cy.server();
    cy.route("PATCH", `/users/${user.id}`).as("updateUser");

    // Update fields
    cy.getBySel("user-settings-firstName-input")
      .clear()
      .type(newFirstName);
    cy.getBySel("user-settings-lastName-input")
      .clear()
      .type(newLastName);
    cy.getBySel("user-settings-email-input")
      .clear()
      .type(newEmail);
    cy.getBySel("user-settings-phoneNumber-input")
      .clear()
      .type(newPhone);

    // Submit
    cy.getBySel("user-settings-submit").should("not.be.disabled").click();

    // Wait for the API call
    cy.wait("@updateUser").its("status").should("eq", 204);

    // Verify that the UI shows the updated values
    cy.getBySel("user-settings-firstName-input")
      .should("have.value", newFirstName);
    cy.getBySel("user-settings-lastName-input")
      .should("have.value", newLastName);
    cy.getBySel("user-settings-email-input")
      .should("have.value", newEmail);
    cy.getBySel("user-settings-phoneNumber-input")
      .should("have.value", newPhone);

    // Verify that the backend data was updated
    cy.database("find", "users", { id: user.id }).then((results) => {
      const updated = results[0];
      expect(updated.firstName).to.eq(newFirstName);
      expect(updated.lastName).to.eq(newLastName);
      expect(updated.email).to.eq(newEmail);
      expect(updated.phoneNumber).to.eq(newPhone);
    });
  });

  it("prevents submission when the form is invalid", () => {
    // Make the form invalid by clearing a required field
    cy.getBySel("user-settings-firstName-input").clear();

    // Submit button should be disabled
    cy.getBySel("user-settings-submit").should("be.disabled");

    // Attempt to click (should not trigger API)
    cy.getBySel("user-settings-submit").click({ force: true });

    // Ensure no PATCH request was made
    cy.server();
    cy.route("PATCH", `/users/${user.id}`).as("updateUser");
    cy.wait(500); // wait a bit to see if any request occurs
    cy.get("@updateUser.all").should("have.length", 0);
  });
});
