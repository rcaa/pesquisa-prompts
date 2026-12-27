/// <reference types="cypress" />

describe("User Settings", () => {
  beforeEach(() => {
    cy.task("db:seed");

    cy.server();
    cy.route("PATCH", "/users/*").as("updateUser");

    cy.loginByApi("Katharina_Bernier");
    cy.visit("/user/settings");
  });

  it("renders the user settings form", () => {
    cy.getBySel("user-settings-form").should("be.visible");
    cy.getBySel("user-settings-firstName-input").should("be.visible");
    cy.getBySel("user-settings-lastName-input").should("be.visible");
    cy.getBySel("user-settings-email-input").should("be.visible");
    cy.getBySel("user-settings-phoneNumber-input").should("be.visible");
    cy.getBySel("user-settings-submit").should("be.visible").and("not.be.disabled");
  });

  it("should display user setting form errors", () => {
    // First name required validation
    cy.getBySel("user-settings-firstName-input").clear();
    cy.get("#user-settings-firstName-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a first name");
    cy.getBySel("user-settings-submit").should("be.disabled");

    // Restore first name
    cy.getBySel("user-settings-firstName-input").type("Katharina");
    cy.get("#user-settings-firstName-input-helper-text").should("not.be.visible");

    // Last name required validation
    cy.getBySel("user-settings-lastName-input").clear();
    cy.get("#user-settings-lastName-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a last name");
    cy.getBySel("user-settings-submit").should("be.disabled");

    // Restore last name
    cy.getBySel("user-settings-lastName-input").type("Bernier");
    cy.get("#user-settings-lastName-input-helper-text").should("not.be.visible");

    // Email format validation
    cy.getBySel("user-settings-email-input").clear().type("invalid-email");
    cy.get("#user-settings-email-input-helper-text")
      .should("be.visible")
      .and("contain", "Must contain a valid email address");
    cy.getBySel("user-settings-submit").should("be.disabled");

    // Email required validation
    cy.getBySel("user-settings-email-input").clear();
    cy.get("#user-settings-email-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter an email address");
    cy.getBySel("user-settings-submit").should("be.disabled");

    // Restore email
    cy.getBySel("user-settings-email-input").type("test@example.com");
    cy.get("#user-settings-email-input-helper-text").should("not.be.visible");

    // Phone number format validation
    cy.getBySel("user-settings-phoneNumber-input").clear().type("invalid-phone");
    cy.get("#user-settings-phoneNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Phone number is not valid");
    cy.getBySel("user-settings-submit").should("be.disabled");

    // Phone number required validation
    cy.getBySel("user-settings-phoneNumber-input").clear();
    cy.get("#user-settings-phoneNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a phone number");
    cy.getBySel("user-settings-submit").should("be.disabled");
  });

  it("updates first name, last name, email, and phone number", () => {
    const updatedFirstName = "UpdatedFirst";
    const updatedLastName = "UpdatedLast";
    const updatedEmail = "updated_user@example.com";
    const updatedPhoneNumber = "202-555-0143";

    cy.getBySel("user-settings-firstName-input").clear().type(updatedFirstName);
    cy.getBySel("user-settings-lastName-input").clear().type(updatedLastName);
    cy.getBySel("user-settings-email-input").clear().type(updatedEmail);
    cy.getBySel("user-settings-phoneNumber-input").clear().type(updatedPhoneNumber);

    cy.getBySel("user-settings-submit").should("not.be.disabled").click();

    cy.wait("@updateUser").then((xhr) => {
      expect(xhr.status).to.equal(204);
    });

    // Verify fields retain updated values after page reload
    cy.reload();

    cy.getBySel("user-settings-firstName-input").should("have.value", updatedFirstName);
    cy.getBySel("user-settings-lastName-input").should("have.value", updatedLastName);
    cy.getBySel("user-settings-email-input").should("have.value", updatedEmail);
    cy.getBySel("user-settings-phoneNumber-input").should("have.value", updatedPhoneNumber);
  });
});
