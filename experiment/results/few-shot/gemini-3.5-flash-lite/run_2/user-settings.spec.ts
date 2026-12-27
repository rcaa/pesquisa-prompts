/// <reference types="cypress" />

describe("User Settings", () => {
  beforeEach(() => {
    cy.task("db:seed");
    cy.server();
    cy.route("PATCH", "/users/*").as("updateUser");
    cy.database("find", "users", { username: "tirtap" }).then((user: any) => {
      cy.loginByXstate(user.username);
    });
  });

  it("renders current user settings and allows updating profile details", () => {
    cy.getBySel("sidenav-user-settings").click();
    cy.url().should("include", "/user/settings");

    cy.getBySel("user-settings-firstName-input")
      .should("have.value", "Tirta")
      .clear()
      .type("Tirta Updated");

    cy.getBySel("user-settings-lastName-input")
      .should("have.value", "Pratama")
      .clear()
      .type("Pratama Updated");

    cy.getBySel("user-settings-email-input")
      .should("have.value", "tirta.pratama@example.com")
      .clear()
      .type("tirta.updated@example.com");

    cy.getBySel("user-settings-phoneNumber-input")
      .should("not.be.empty")
      .clear()
      .type("555-0199");

    cy.getBySel("user-settings-submit").click();

    cy.wait("@updateUser").its("status").should("equal", 204);
  });

  it("displays validation feedback and disables submission when required fields are cleared", () => {
    cy.getBySel("sidenav-user-settings").click();
    cy.url().should("include", "/user/settings");

    cy.getBySel("user-settings-firstName-input").clear().blur();
    cy.getBySel("user-settings-firstName-input")
      .parent()
      .should("contain", "Enter a first name");

    cy.getBySel("user-settings-lastName-input").clear().blur();
    cy.getBySel("user-settings-lastName-input")
      .parent()
      .should("contain", "Enter a last name");

    cy.getBySel("user-settings-email-input").clear().blur();
    cy.getBySel("user-settings-email-input")
      .parent()
      .should("contain", "Enter an email address");

    cy.getBySel("user-settings-phoneNumber-input").clear().blur();
    cy.getBySel("user-settings-phoneNumber-input")
      .parent()
      .should("contain", "Enter a phone number");

    cy.getBySel("user-settings-submit").should("be.disabled");
  });
});
