import { isMobile } from "../../support/utils";

describe("User Sign-up and Login", () => {
  const defaultPassword = Cypress.env("defaultPassword") || "s3cret";

  beforeEach(() => {
    cy.task("db:seed");
  });

  it("should redirect unauthenticated user to signin page", () => {
    cy.visit("/");
    cy.location("pathname").should("equal", "/signin");
  });

  it("should redirect to the home page after login", () => {
    cy.database("find", "users").then((user: any) => {
      cy.login(user.username, defaultPassword);
      cy.location("pathname").should("equal", "/");
    });
  });

  it("should remember a user for 30 days after login with 'remember me' checked", () => {
    cy.database("find", "users").then((user: any) => {
      cy.login(user.username, defaultPassword, true);
      cy.location("pathname").should("equal", "/");
      cy.getCookie("connect.sid").should("have.property", "expiry");
    });
  });

  it("should allow a visitor to sign-up, login, and logout", () => {
    cy.visit("/signup");

    cy.getBySel("signup-first-name").type("Ned");
    cy.getBySel("signup-last-name").type("Stark");
    cy.getBySel("signup-username").type("ned_stark");
    cy.getBySel("signup-password").type("winteriscoming");
    cy.getBySel("signup-confirmPassword").type("winteriscoming");
    cy.getBySel("signup-submit").click();

    cy.location("pathname").should("equal", "/signin");

    cy.login("ned_stark", "winteriscoming");

    cy.getBySel("user-onboarding-dialog").should("be.visible");
    cy.getBySel("user-onboarding-dialog-title").should(
      "contain",
      "Get Started with Real World App"
    );
    cy.getBySel("user-onboarding-next").click();

    cy.getBySel("user-onboarding-dialog-title").should("contain", "Create Bank Account");
    cy.getBySel("bankaccount-bankName-input").type("The Iron Bank");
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

    cy.getBySel("signup-first-name").type("Ned");
    cy.getBySel("signup-first-name").find("input").clear().blur();
    cy.get("#firstName-helper-text").should("contain", "First Name is required");

    cy.getBySel("signup-last-name").type("Stark");
    cy.getBySel("signup-last-name").find("input").clear().blur();
    cy.get("#lastName-helper-text").should("contain", "Last Name is required");

    cy.getBySel("signup-username").type("ned_stark");
    cy.getBySel("signup-username").find("input").clear().blur();
    cy.get("#username-helper-text").should("contain", "Username is required");

    cy.getBySel("signup-password").type("win");
    cy.getBySel("signup-password").find("input").blur();
    cy.get("#password-helper-text").should(
      "contain",
      "Password must contain at least 4 characters"
    );

    cy.getBySel("signup-password").find("input").clear().type("winteriscoming");
    cy.getBySel("signup-confirmPassword").type("winterisnotcoming");
    cy.getBySel("signup-confirmPassword").find("input").blur();
    cy.get("#confirmPassword-helper-text").should("contain", "Password does not match");

    cy.getBySel("signup-submit").should("be.disabled");
  });

  it("should display login errors", () => {
    cy.visit("/signin");

    cy.getBySel("signin-username").type("invalid_user");
    cy.getBySel("signin-password").type("invalid_password");
    cy.getBySel("signin-submit").click();

    cy.getBySel("signin-error").should("be.visible");
  });

  it("should error for an invalid password", () => {
    cy.visit("/signin");

    cy.getBySel("signin-password").type("abc");
    cy.getBySel("signin-password").find("input").blur();
    cy.get("#password-helper-text").should(
      "contain",
      "Password must contain at least 4 characters"
    );
    cy.getBySel("signin-submit").should("be.disabled");
  });

  it("should error for an invalid username", () => {
    cy.visit("/signin");

    cy.getBySel("signin-username").type("a");
    cy.getBySel("signin-username").find("input").clear().blur();
    cy.get("#username-helper-text").should("contain", "Username is required");
    cy.getBySel("signin-submit").should("be.disabled");
  });
});
