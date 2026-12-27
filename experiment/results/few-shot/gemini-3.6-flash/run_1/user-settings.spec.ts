/// <reference types="cypress" />

describe("User Settings", () => {
  beforeEach(() => {
    cy.task("db:seed");
    cy.server();
    cy.route("PATCH", "/users/*").as("updateUser");
    cy.loginByApi("Katharina_Bernier");
    cy.visit("/user/settings");
  });

  it("renders the user settings form with initial user profile details", () => {
    cy.getBySel("user-settings-form").should("be.visible");
    cy.getBySel("user-settings-firstName-input").should("have.value", "Katharina");
    cy.getBySel("user-settings-lastName-input").should("have.value", "Bernier");
    cy.getBySel("user-settings-email-input").should(
      "have.value",
      "Katharina_Bernier@yahoo.com"
    );
    cy.getBySel("user-settings-phoneNumber-input").should("not.be.empty");
    cy.getBySel("user-settings-submit").should("not.be.disabled");
  });

  it("displays validation error when first name is cleared", () => {
    cy.getBySel("user-settings-firstName-input").clear().blur();
    cy.get("#user-settings-firstName-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a first name");
    cy.getBySel("user-settings-submit").should("be.disabled");
  });

  it("displays validation error when last name is cleared", () => {
    cy.getBySel("user-settings-lastName-input").clear().blur();
    cy.get("#user-settings-lastName-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a last name");
    cy.getBySel("user-settings-submit").should("be.disabled");
  });

  it("displays validation errors for invalid and missing email address", () => {
    cy.getBySel("user-settings-email-input").clear().type("invalid-email").blur();
    cy.get("#user-settings-email-input-helper-text")
      .should("be.visible")
      .and("contain", "Must contain a valid email address");
    cy.getBySel("user-settings-submit").should("be.disabled");

    cy.getBySel("user-settings-email-input").clear().blur();
    cy.get("#user-settings-email-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter an email address");
    cy.getBySel("user-settings-submit").should("be.disabled");
  });

  it("displays validation errors for invalid and missing phone number", () => {
    cy.getBySel("user-settings-phoneNumber-input").clear().type("abc-123").blur();
    cy.get("#user-settings-phoneNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Phone number is not valid");
    cy.getBySel("user-settings-submit").should("be.disabled");

    cy.getBySel("user-settings-phoneNumber-input").clear().blur();
    cy.get("#user-settings-phoneNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a phone number");
    cy.getBySel("user-settings-submit").should("be.disabled");
  });

  it("updates user profile details successfully", () => {
    const updatedUser = {
      firstName: "Kate",
      lastName: "Bernier-Smith",
      email: "kate.bernier@example.com",
      phoneNumber: "555-019-2834",
    };

    cy.getBySel("user-settings-firstName-input").clear().type(updatedUser.firstName);
    cy.getBySel("user-settings-lastName-input").clear().type(updatedUser.lastName);
    cy.getBySel("user-settings-email-input").clear().type(updatedUser.email);
    cy.getBySel("user-settings-phoneNumber-input").clear().type(updatedUser.phoneNumber);

    cy.getBySel("user-settings-submit").should("not.be.disabled").click();

    cy.wait("@updateUser").its("status").should("equal", 204);

    cy.reload();

    cy.getBySel("user-settings-firstName-input").should("have.value", updatedUser.firstName);
    cy.getBySel("user-settings-lastName-input").should("have.value", updatedUser.lastName);
    cy.getBySel("user-settings-email-input").should("have.value", updatedUser.email);
    cy.getBySel("user-settings-phoneNumber-input").should("have.value", updatedUser.phoneNumber);
  });
});
