import { isMobile } from "../../support/utils";
import { User } from "../../../src/models";

describe("User Sign-up and Login", () => {
  beforeEach(() => {
    cy.task("db:seed");
  });

  it("should redirect unauthenticated user to signin page", () => {
    cy.visit("/");
    cy.location("pathname").should("equal", "/signin");
  });

  it("should redirect to the home page after login", () => {
    cy.database("find", "users").then((user: User) => {
      cy.login(user.username, Cypress.env("defaultPassword") || "s3cret");
    });
    cy.location("pathname").should("equal", "/");
  });

  it("should remember a user session", () => {
    cy.database("find", "users").then((user: User) => {
      cy.login(user.username, Cypress.env("defaultPassword") || "s3cret", true);
    });
    cy.getCookie("connect.sid").should("have.property", "expiry");
  });

  it("should allow a visitor to sign-up, login, and logout", () => {
    const password = Cypress.env("defaultPassword") || "s3cret";

    cy.visit("/signup");

    cy.getBySel("signup-first-name").type("Jane");
    cy.getBySel("signup-last-name").type("Doe");
    cy.getBySel("signup-username").type("Jane_Doe");
    cy.getBySel("signup-password").type(password);
    cy.getBySel("signup-confirmPassword").type(password);
    cy.getBySel("signup-submit").click();

    cy.location("pathname").should("equal", "/signin");

    cy.login("Jane_Doe", password);

    cy.getBySel("user-onboarding-dialog").should("be.visible");
    cy.getBySel("user-onboarding-next").click();

    cy.getBySel("bankaccount-bankName-input").type("The Best Bank");
    cy.getBySel("bankaccount-routingNumber-input").type("987654321");
    cy.getBySel("bankaccount-accountNumber-input").type("123456789");
    cy.getBySel("bankaccount-submit").click();

    cy.getBySel("user-onboarding-dialog-title").should("contain", "Finished");
    cy.getBySel("user-onboarding-next").click();

    cy.getBySel("user-onboarding-dialog").should("not.exist");

    if (isMobile()) {
      cy.getBySel("sidenav-toggle").click();
    }
    cy.getBySel("sidenav-signout").click();

    cy.location("pathname").should("equal", "/signin");
  });

  it("should display signup errors", () => {
    cy.visit("/signup");

    cy.getBySel("signup-first-name").type("Jane").find("input").clear().blur();
    cy.get("#firstName-helper-text")
      .should("be.visible")
      .and("contain", "First Name is required");

    cy.getBySel("signup-last-name").type("Doe").find("input").clear().blur();
    cy.get("#lastName-helper-text")
      .should("be.visible")
      .and("contain", "Last Name is required");

    cy.getBySel("signup-username").type("janedoe").find("input").clear().blur();
    cy.get("#username-helper-text")
      .should("be.visible")
      .and("contain", "Username is required");

    cy.getBySel("signup-password").type("abc").find("input").blur();
    cy.get("#password-helper-text")
      .should("be.visible")
      .and("contain", "Password must contain at least 4 characters");

    cy.getBySel("signup-confirmPassword").type("abc").find("input").blur();
    cy.get("#confirmPassword-helper-text")
      .should("be.visible")
      .and("contain", "Password does not match");

    cy.getBySel("signup-submit").should("be.disabled");
  });

  it("should display login errors", () => {
    cy.visit("/signin");

    cy.getBySel("signin-username").type("abc").find("input").clear().blur();
    cy.get("#username-helper-text")
      .should("be.visible")
      .and("contain", "Username is required");

    cy.getBySel("signin-password").type("abc").find("input").blur();
    cy.get("#password-helper-text")
      .should("be.visible")
      .and("contain", "Password must contain at least 4 characters");

    cy.getBySel("signin-submit").should("be.disabled");
  });

  it("should error for an invalid user", () => {
    cy.visit("/signin");

    cy.getBySel("signin-username").type("invalid_user_name");
    cy.getBySel("signin-password").type("s3cret");
    cy.getBySel("signin-submit").click();

    cy.getBySel("signin-error").should("be.visible");
  });

  it("should error for an invalid password for existing user", () => {
    cy.visit("/signin");

    cy.database("find", "users").then((user: User) => {
      cy.getBySel("signin-username").type(user.username);
      cy.getBySel("signin-password").type("wrong_password");
      cy.getBySel("signin-submit").click();

      cy.getBySel("signin-error").should("be.visible");
    });
  });
});
