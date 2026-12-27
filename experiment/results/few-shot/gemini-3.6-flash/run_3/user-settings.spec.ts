/// <reference types="cypress" />

describe("User Settings", () => {
  beforeEach(() => {
    cy.task("db:seed");
    cy.loginByApi("Katharina_Bernier");
    cy.visit("/user/settings");
  });

  it("should render the user settings form with initial user data", () => {
    cy.database("find", "users", { username: "Katharina_Bernier" }).then((user: any) => {
      cy.getBySel("user-settings-form").should("be.visible");
      cy.getBySel("user-settings-firstName-input").should("have.value", user.firstName);
      cy.getBySel("user-settings-lastName-input").should("have.value", user.lastName);
      cy.getBySel("user-settings-email-input").should("have.value", user.email);
      cy.getBySel("user-settings-phoneNumber-input").should("have.value", user.phoneNumber);
    });
  });

  it("should display error messages when required fields are cleared", () => {
    cy.getBySel("user-settings-firstName-input").clear().blur();
    cy.get("#user-settings-firstName-input-helper-text").should("contain", "Enter a first name");

    cy.getBySel("user-settings-lastName-input").clear().blur();
    cy.get("#user-settings-lastName-input-helper-text").should("contain", "Enter a last name");

    cy.getBySel("user-settings-email-input").clear().blur();
    cy.get("#user-settings-email-input-helper-text").should("contain", "Enter an email address");

    cy.getBySel("user-settings-phoneNumber-input").clear().blur();
    cy.get("#user-settings-phoneNumber-input-helper-text").should("contain", "Enter a phone number");

    cy.getBySel("user-settings-submit").should("be.disabled");
  });

  it("should display error messages for invalid email and phone number formats", () => {
    cy.getBySel("user-settings-email-input").clear().type("invalid-email-address").blur();
    cy.get("#user-settings-email-input-helper-text").should(
      "contain",
      "Must contain a valid email address"
    );

    cy.getBySel("user-settings-phoneNumber-input").clear().type("abc-123").blur();
    cy.get("#user-settings-phoneNumber-input-helper-text").should(
      "contain",
      "Phone number is not valid"
    );

    cy.getBySel("user-settings-submit").should("be.disabled");
  });

  it("should successfully update user profile details", () => {
    cy.server();
    cy.route("PATCH", "/users/*").as("updateUser");

    const newFirstName = "UpdatedFirstName";
    const newLastName = "UpdatedLastName";
    const newEmail = "updated.user@example.com";
    const newPhone = "555-123-4567";

    cy.getBySel("user-settings-firstName-input").clear().type(newFirstName);
    cy.getBySel("user-settings-lastName-input").clear().type(newLastName);
    cy.getBySel("user-settings-email-input").clear().type(newEmail);
    cy.getBySel("user-settings-phoneNumber-input").clear().type(newPhone);

    cy.getBySel("user-settings-submit").should("not.be.disabled").click();

    cy.wait("@updateUser").its("status").should("equal", 204);

    cy.reload();
    cy.getBySel("user-settings-firstName-input").should("have.value", newFirstName);
    cy.getBySel("user-settings-lastName-input").should("have.value", newLastName);
    cy.getBySel("user-settings-email-input").should("have.value", newEmail);
    cy.getBySel("user-settings-phoneNumber-input").should("have.value", newPhone);
  });
});
