/// <reference types="cypress" />

describe("User Settings", () => {
  let user: any;

  beforeEach(() => {
    cy.task("db:seed");

    cy.server();
    cy.route("PATCH", "**/users/*").as("updateUser");

    cy.database("find", "users").then((foundUser: any) => {
      user = foundUser;
      cy.loginByApi(user.username);
    });

    cy.visit("/user/settings");
  });

  it("renders user settings form with initial user profile data", () => {
    cy.getBySel("user-settings-form").should("be.visible");
    cy.getBySel("user-settings-firstName-input").should("have.value", user.firstName);
    cy.getBySel("user-settings-lastName-input").should("have.value", user.lastName);
    cy.getBySel("user-settings-email-input").should("have.value", user.email);
    cy.getBySel("user-settings-phoneNumber-input").should("have.value", user.phoneNumber);
    cy.getBySel("user-settings-submit").should("not.be.disabled");
  });

  it("validates required fields and disables submission when empty", () => {
    cy.getBySel("user-settings-firstName-input").clear().blur();
    cy.contains("Enter a first name").should("be.visible");
    cy.getBySel("user-settings-submit").should("be.disabled");

    cy.getBySel("user-settings-lastName-input").clear().blur();
    cy.contains("Enter a last name").should("be.visible");
    cy.getBySel("user-settings-submit").should("be.disabled");

    cy.getBySel("user-settings-email-input").clear().blur();
    cy.contains("Enter an email address").should("be.visible");
    cy.getBySel("user-settings-submit").should("be.disabled");

    cy.getBySel("user-settings-phoneNumber-input").clear().blur();
    cy.contains("Enter a phone number").should("be.visible");
    cy.getBySel("user-settings-submit").should("be.disabled");
  });

  it("displays validation error for invalid email format", () => {
    cy.getBySel("user-settings-email-input").clear().type("invalid-email").blur();
    cy.contains("Must contain a valid email address").should("be.visible");
    cy.getBySel("user-settings-submit").should("be.disabled");
  });

  it("displays validation error for invalid phone number format", () => {
    cy.getBySel("user-settings-phoneNumber-input").clear().type("abc-123").blur();
    cy.contains("Phone number is not valid").should("be.visible");
    cy.getBySel("user-settings-submit").should("be.disabled");
  });

  it("updates user settings successfully", () => {
    const updatedFirstName = "Alex";
    const updatedLastName = "Morgan";
    const updatedEmail = "alex.morgan@example.com";
    const updatedPhoneNumber = "555-019-2834";

    cy.getBySel("user-settings-firstName-input").clear().type(updatedFirstName);
    cy.getBySel("user-settings-lastName-input").clear().type(updatedLastName);
    cy.getBySel("user-settings-email-input").clear().type(updatedEmail);
    cy.getBySel("user-settings-phoneNumber-input").clear().type(updatedPhoneNumber);

    cy.getBySel("user-settings-submit").should("not.be.disabled").click();

    cy.wait("@updateUser").its("status").should("equal", 204);

    cy.reload();

    cy.getBySel("user-settings-firstName-input").should("have.value", updatedFirstName);
    cy.getBySel("user-settings-lastName-input").should("have.value", updatedLastName);
    cy.getBySel("user-settings-email-input").should("have.value", updatedEmail);
    cy.getBySel("user-settings-phoneNumber-input").should("have.value", updatedPhoneNumber);
  });
});
