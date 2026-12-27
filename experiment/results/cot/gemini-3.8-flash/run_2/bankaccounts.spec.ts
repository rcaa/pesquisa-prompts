import { isMobile } from "../../support/utils";

describe("Bank Accounts", () => {
  const navigateToBankAccounts = () => {
    if (isMobile()) {
      cy.getBySel("sidenav-toggle").click();
    }
    cy.getBySel("sidenav-bankaccounts").click();
    cy.location("pathname").should("include", "/bankaccounts");
  };

  beforeEach(() => {
    cy.task("db:seed");

    cy.server();
    cy.route("POST", "/bankAccounts").as("createBankAccount");
    cy.route("DELETE", "/bankAccounts/*").as("deleteBankAccount");

    cy.database("find", "users").then((user: any) => {
      cy.loginByXstate(user.username);
    });
  });

  it("should display bank accounts list", () => {
    navigateToBankAccounts();

    cy.getBySel("bankaccount-new").should("be.visible");
    cy.getBySelLike("bankaccount-list-item").should("have.length.greaterThan", 0);
  });

  it("creates a new bank account", () => {
    navigateToBankAccounts();

    cy.getBySel("bankaccount-new").click();
    cy.location("pathname").should("equal", "/bankaccounts/new");

    const bankName = "Standard Charter Bank";
    const routingNumber = "123456789";
    const accountNumber = "987654321";

    cy.getBySel("bankaccount-bankName-input").type(bankName);
    cy.getBySel("bankaccount-routingNumber-input").type(routingNumber);
    cy.getBySel("bankaccount-accountNumber-input").type(accountNumber);

    cy.getBySel("bankaccount-submit").should("not.be.disabled").click();

    cy.wait("@createBankAccount");

    cy.location("pathname").should("equal", "/bankaccounts");
    cy.getBySelLike("bankaccount-list-item").should("contain", bankName);
  });

  it("should display bank account form errors and prevent submission", () => {
    navigateToBankAccounts();

    cy.getBySel("bankaccount-new").click();
    cy.location("pathname").should("equal", "/bankaccounts/new");

    // Bank name validation
    cy.getBySel("bankaccount-bankName-input").focus().blur();
    cy.get("#bankaccount-bankName-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a bank name");

    cy.getBySel("bankaccount-bankName-input").type("Bank").blur();
    cy.get("#bankaccount-bankName-input-helper-text")
      .should("be.visible")
      .and("contain", "Must contain at least 5 characters");

    // Routing number validation
    cy.getBySel("bankaccount-routingNumber-input").focus().blur();
    cy.get("#bankaccount-routingNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a valid bank routing number");

    cy.getBySel("bankaccount-routingNumber-input").type("1234").blur();
    cy.get("#bankaccount-routingNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Must contain a valid routing number");

    // Account number validation
    cy.getBySel("bankaccount-accountNumber-input").focus().blur();
    cy.get("#bankaccount-accountNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a valid bank account number");

    cy.getBySel("bankaccount-accountNumber-input").type("12345678").blur();
    cy.get("#bankaccount-accountNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Must contain at least 9 digits");

    cy.getBySel("bankaccount-accountNumber-input").clear().type("1234567890123").blur();
    cy.get("#bankaccount-accountNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Must contain no more than 12 digits");

    cy.getBySel("bankaccount-submit").should("be.disabled");

    // Clear and fill with valid data to verify button becomes enabled
    cy.getBySel("bankaccount-bankName-input").clear().type("Valid Bank Name");
    cy.getBySel("bankaccount-routingNumber-input").clear().type("123456789");
    cy.getBySel("bankaccount-accountNumber-input").clear().type("123456789");

    cy.getBySel("bankaccount-submit").should("not.be.disabled");
  });

  it("soft deletes a bank account", () => {
    navigateToBankAccounts();

    cy.getBySelLike("bankaccount-list-item")
      .first()
      .then(($item) => {
        const itemTestId = $item.attr("data-test");

        cy.wrap($item).find("[data-test=bankaccount-delete]").click();

        cy.wait("@deleteBankAccount");

        cy.get(`[data-test="${itemTestId}"]`).should("contain", "(Deleted)");
        cy.get(`[data-test="${itemTestId}"]`)
          .find("[data-test=bankaccount-delete]")
          .should("not.exist");
      });
  });

  it("renders an empty list when user has no bank accounts", () => {
    cy.route("GET", "/bankAccounts", { results: [] }).as("getBankAccounts");

    navigateToBankAccounts();

    cy.wait("@getBankAccounts");

    cy.getBySel("empty-list-header").should("be.visible").and("contain", "No Bank Accounts");
    cy.getBySel("bankaccount-list").should("not.exist");
  });
});
