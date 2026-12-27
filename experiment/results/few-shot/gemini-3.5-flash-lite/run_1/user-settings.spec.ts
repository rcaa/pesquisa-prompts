/// <reference types="cypress" />

describe("User Settings", () => {
  beforeEach(() => {
    cy.task("db:seed");
    cy.server();
    cy.route("PATCH", "/users/*").as("updateUser");
    cy.login("tAtiana_TrANTow21", "s3cret");
    cy.getBySel("sidenav-user-settings").click();
  });

  it("renders user settings form with current user profile information", () => {
    cy.getBySel("user-settings-form").should("be.visible");
    cy.getBySel("user-settings-firstName-input").should("have.value", "Tatiana");
    cy.getBySel("user-settings-lastName-input").should("have.value", "Trantow");
    cy.getBySel("user-settings-email-input").should("have.value", "Tatiana.Trantow21@gmail.com");
    cy.getBySel("user-settings-phoneNumber-input").should("not.have.value", "");
    cy.getBySel("user-settings-submit").should("be.enabled");
  });

  it("validates required fields and shows error messages when fields are cleared", () => {
    cy.getBySel("user-settings-firstName-input").clear().blur();
    cy.getBySel("user-settings-firstName-input").should("have.attr", "aria-invalid", "true");
    cy.getBySel("user-settings-submit").should("be.disabled");

    cy.getBySel("user-settings-firstName-input").type("NewFirstName");
    cy.getBySel("user-settings-firstName-input").should("have.attr", "aria-invalid", "false");
    cy.getBySel("user-settings-submit").should("be.enabled");

    cy.getBySel("user-settings-email-input").clear().blur();
    cy.getBySel("user-settings-email-input").should("have.attr", "aria-invalid", "true");
    cy.getBySel("user-settings-submit").should("be.disabled");
  });

  it("successfully updates user profile details and submits form", () => {
    cy.getBySel("user-settings-firstName-input").clear().type("UpdatedFirstName");
    cy.getBySel("user-settings-lastName-input").clear().type("UpdatedLastName");
    cy.getBySel("user-settings-email-input").clear().type("updated.email@realworld.app");
    cy.getBySel("user-settings-phoneNumber-input").clear().type("5551234567");

    cy.getBySel("user-settings-submit").click();

    cy.wait("@updateUser").its("status").should("equal", 204);
    cy.getBySel("user-settings-firstName-input").should("have.value", "UpdatedFirstName");
    cy.getBySel("user-settings-lastName-input").should("have.value", "UpdatedLastName");
    cy.getBySel("user-settings-email-input").should("have.value", "updated.email@realworld.app");
    cy.getBySel("user-settings-phoneNumber-input").should("have.value", "5551234567");
  });
});
