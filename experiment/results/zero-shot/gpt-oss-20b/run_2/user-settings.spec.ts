/// <reference types="cypress" />

import { User } from "../../src/models/user";

describe("User Settings", () => {
  const testUser = {
    username: "testuser",
    password: "Password123!",
    firstName: "Test",
    lastName: "User",
    email: "testuser@example.com",
    phoneNumber: "+1 555 123 4567",
    defaultPrivacyLevel: "PUBLIC",
  };

  before(() => {
    // Seed the database once for all tests
    cy.task("db:seed");
  });

  beforeEach(() => {
    // Login as the test user before each test
    cy.loginByXstate(testUser.username, testUser.password);
  });

  afterEach(() => {
    // Logout after each test
    cy.logoutByXstate();
  });

  it("renders the user settings form with current values", () => {
    cy.visit("/settings");
    cy.getBySel("user-settings-form").should("be.visible");

    cy.getBySel("user-settings-firstName-input")
      .should("have.value", testUser.firstName);
    cy.getBySel("user-settings-lastName-input")
      .should("have.value", testUser.lastName);
    cy.getBySel("user-settings-email-input")
      .should("have.value", testUser.email);
    cy.getBySel("user-settings-phoneNumber-input")
      .should("have.value", testUser.phoneNumber);
  });

  it("shows validation errors for required fields", () => {
    cy.visit("/settings");
    cy.getBySel("user-settings-firstName-input").clear();
    cy.getBySel("user-settings-lastName-input").clear();
    cy.getBySel("user-settings-email-input").clear();
    cy.getBySel("user-settings-phoneNumber-input").clear();

    cy.getBySel("user-settings-submit").click();

    cy.getBySel("user-settings-firstName-input")
      .parent()
      .find(".MuiFormHelperText-root")
      .should("contain.text", "Enter a first name");
    cy.getBySel("user-settings-lastName-input")
      .parent()
      .find(".MuiFormHelperText-root")
      .should("contain.text", "Enter a last name");
    cy.getBySel("user-settings-email-input")
      .parent()
      .find(".MuiFormHelperText-root")
      .should("contain.text", "Enter an email address");
    cy.getBySel("user-settings-phoneNumber-input")
      .parent()
      .find(".MuiFormHelperText-root")
      .should("contain.text", "Enter a phone number");
  });

  it("shows validation error for invalid email", () => {
    cy.visit("/settings");
    cy.getBySel("user-settings-email-input")
      .clear()
      .type("invalid-email");
    cy.getBySel("user-settings-submit").click();

    cy.getBySel("user-settings-email-input")
      .parent()
      .find(".MuiFormHelperText-root")
      .should("contain.text", "Must contain a valid email address");
  });

  it("shows validation error for invalid phone number", () => {
    cy.visit("/settings");
    cy.getBySel("user-settings-phoneNumber-input")
      .clear()
      .type("123");
    cy.getBySel("user-settings-submit").click();

    cy.getBySel("user-settings-phoneNumber-input")
      .parent()
      .find(".MuiFormHelperText-root")
      .should("contain.text", "Phone number is not valid");
  });

  it("updates user profile successfully", () => {
    const updated: Partial<User> = {
      firstName: "Updated",
      lastName: "Name",
      email: "updated@example.com",
      phoneNumber: "+1 555 987 6543",
      defaultPrivacyLevel: "PRIVATE",
    };

    cy.visit("/settings");
    cy.getBySel("user-settings-firstName-input")
      .clear()
      .type(updated.firstName!);
    cy.getBySel("user-settings-lastName-input")
      .clear()
      .type(updated.lastName!);
    cy.getBySel("user-settings-email-input")
      .clear()
      .type(updated.email!);
    cy.getBySel("user-settings-phoneNumber-input")
      .clear()
      .type(updated.phoneNumber!);

    cy.getBySel("user-settings-submit").click();

    // The button should be disabled while submitting
    cy.getBySel("user-settings-submit").should("be.disabled");

    // Wait for the API call to finish
    cy.wait(500);

    // Verify that the form now shows the updated values
    cy.getBySel("user-settings-firstName-input")
      .should("have.value", updated.firstName);
    cy.getBySel("user-settings-lastName-input")
      .should("have.value", updated.lastName);
    cy.getBySel("user-settings-email-input")
      .should("have.value", updated.email);
    cy.getBySel("user-settings-phoneNumber-input")
      .should("have.value", updated.phoneNumber);

    // Verify that the backend data was updated
    cy.database("find", "users", { id: testUser.username }).then((users) => {
      const user = users[0];
      expect(user.firstName).to.eq(updated.firstName);
      expect(user.lastName).to.eq(updated.lastName);
      expect(user.email).to.eq(updated.email);
      expect(user.phoneNumber).to.eq(updated.phoneNumber);
      expect(user.defaultPrivacyLevel).to.eq(updated.defaultPrivacyLevel);
    });
  });
});
